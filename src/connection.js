const mysql = require("mysql2");
const config = require("./config");

const connection = mysql.createConnection({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
});

connection.connect((err) => {
  if (err) {
    console.error("❌ Error connecting to MySQL:", err.message);
    return;
  }
  console.log("✅ Connected to MySQL database!");
});

module.exports = connection;

/*
const mysql = require("mysql2");

// הגדרת החיבור
const connection = mysql.createConnection({
  host: "localhost", // שרת MySQL שלך
  user: "root", // המשתמש שלך
  password: "FhYpXs2D2adqWj", // הסיסמה שהגדרת
  database: "fiverr", // שם מסד הנתונים שברצונך להשתמש בו
});

// חיבור ל‑MySQL
connection.connect((err) => {
  if (err) {
    console.error("Error connecting to MySQL:", err.message);
    return;
  }
  console.log("Connected to MySQL database!");
});

module.exports = connection;
*/
