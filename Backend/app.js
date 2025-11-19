const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

const SECRET = "secret123";

// middleware
function auth(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

app.get("/", (req, res) => {
  res.send("Backend is running");
});

// signup
app.post("/signup", async (req, res) => {
  const { email, username, password } = req.body;
  const hash = await bcrypt.hash(password, 10);

  db.run(
    "INSERT INTO users (email, username, password) VALUES (?, ?, ?)",
    [email, username, hash],
    function (err) {
      if (err) return res.json({ error: err.message });
      res.json({ message: "User created" });
    }
  );
});

// login
app.post("/login", (req, res) => {
  const { email, password } = req.body;

  db.get("SELECT * FROM users WHERE email = ?", [email], async (err, user) => {
    if (!user) return res.json({ error: "User not found" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.json({ error: "Wrong password" });

    const token = jwt.sign({ user_id: user.user_id }, SECRET);
    res.json({ token });
  });
});

// create donation
app.post("/donation", auth, (req, res) => {
  const { items, quantity } = req.body;

  db.run(
    `INSERT INTO donations (user_id, items, quantity, created_at)
     VALUES (?, ?, ?, datetime('now'))`,
    [req.user.user_id, JSON.stringify(items), quantity],
    function (err) {
      if (err) return res.json({ error: err.message });
      res.json({ donation_id: this.lastID, message: "Donation added" });
    }
  );
});

// view my donations + distribution
app.get("/donation/mine", auth, (req, res) => {
  db.all(
    `
    SELECT d.*, dist.address, dist.state 
    FROM donations d
    LEFT JOIN distribution dist ON dist.donation_id = d.donation_id
    WHERE d.user_id = ?
    `,
    [req.user.user_id],
    (err, rows) => res.json(rows)
  );
});

// distribution list
app.get("/distribution", (req, res) => {
  db.all("SELECT * FROM distribution", [], (err, rows) => res.json(rows));
});

app.listen(4000, () => console.log("Backend running on 4000"));
