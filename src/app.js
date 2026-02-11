require("dotenv").config();
const express = require("express");

const app = express();
app.use(express.json());

const shortenerRoutes = require("./routes/shortener.routes");
app.use("/", shortenerRoutes);

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
