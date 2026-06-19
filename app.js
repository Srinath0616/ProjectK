require("dotenv").config();
const express = require("express");
const app = express();

// const path = require('path')
const userModel = require("./models/user");
const postModel = require("./models/post");

const cookieParser = require("cookie-parser");
const bcrypt = require("bcrypt"); // to Hash The Password
const jwt = require("jsonwebtoken"); // To Make user Logged in and send him token
const user = require("./models/user");

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.render("index");
});
app.get("/login", (req, res) => {
  res.render("login");
});
app.get("/profile", isLoggedIn, async (req, res) => {
  console.log("req.user =", req.user);

  let user = await userModel
    .findOne({
      email: req.user.email,
    })
    .populate("posts");

  console.log("user =", user);

  res.render("profile", { user });
});
app.get("/like/:id", isLoggedIn, async (req, res) => {
  let post = await postModel.findOne({ _id: req.params.id }).populate("user");
  if (post.likes.indexOf(req.user.userId) === -1) {
    post.likes.push(req.user.userId);
  } else {
    post.likes.splice(post.likes.indexOf(req.user.userId), 1);
  }
  await post.save();
  res.redirect("/profile");
});
app.get("/edit/:id", isLoggedIn, async (req, res) => {
  let post = await postModel.findOne({ _id: req.params.id }).populate("user");
  res.render("edit", { post });
});
app.post("/update/:id", isLoggedIn, async (req, res) => {
  let post = await postModel.findOneAndUpdate(
    { _id: req.params.id },
    { content: req.body.content },
  );
  res.redirect("/profile");
});
app.post("/post", isLoggedIn, async (req, res) => {
  let user = await userModel.findOne({ email: req.user.email });
  let { content } = req.body;
  let post = await postModel.create({
    user: user._id,
    content: content,
  });
  user.posts.push(post._id);
  await user.save();
  res.redirect("/profile");
});

app.post("/register", async (req, res) => {
  // Before register a new user ensure that the user is not in the database
  let { email, password, username, age, name } = req.body;
  let user = await userModel.findOne({ email });

  if (user) return res.status(500).send("User exists");

  // if the user is not exists then create that user, and for now only care about things not the errorhandling
  bcrypt.genSalt(10, (req, salt) => {
    bcrypt.hash(password, salt, async (err, hash) => {
      let user = await userModel.create({
        name,
        username,
        email,
        password: hash,
        age,
      }); // Created User with all the names

      let token = jwt.sign(
        { email: email, userId: user._id },
        process.env.JWT_SECRET,
      );
      res.cookie("token", token);

      // Registered Successfully ask user to login ot continue
      res.redirect("/login");
    });
  });
});

app.post("/login", async (req, res) => {
  let { email, password } = req.body;
  let user = await userModel.findOne({ email });

  if (!user) return res.status(500).send("Something Went Wrong");

  bcrypt.compare(password, user.password, (err, result) => {
    if (result) {
      let token = jwt.sign(
        { email: email, userId: user._id },
        process.env.JWT_SECRET,
      );
      res.cookie("token", token);
      res.redirect("/profile");
    } else res.redirect("/login");
  });

  //   let token = jwt.sign({ email: email, userId: user.__id }, "secret");
  //   res.cookie("token", token);
});

app.get("/logout", (req, res) => {
  res.cookie("token", "");
  res.redirect("/login");
});

function isLoggedIn(req, res, next) {
  if (!req.cookies.token) {
    return res.redirect("/login");
  } else {
    let data = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
    req.user = data;
    next();
  }
}
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});