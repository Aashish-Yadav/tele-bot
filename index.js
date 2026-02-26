require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const mongoose = require("mongoose");

const User = require("./models/User");
const File = require("./models/File");

const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

const ADMIN_ID = Number(process.env.ADMIN_ID);

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch(err => console.log(err));

/* ===============================
   1️⃣ ADMIN UPLOAD VIDEO
================================= */

bot.on("video", async (msg) => {
  const chatId = msg.chat.id;

  // ✅ Allow only admin
  if (msg.from.id !== ADMIN_ID) {
    return bot.sendMessage(chatId, "You are not allowed.");
  }

  const fileId = msg.video.file_id;
  const uniqueId = Math.random().toString(36).substring(2, 10);

  await File.create({
    fileId,
    uniqueId
  });

  const link = `${process.env.DOMAIN}?file_id=${uniqueId}`;

  bot.sendMessage(chatId, `✅ Video Stored!\n\nShare this link:\n${link}`);
});


/* ===============================
   2️⃣ HANDLE START WITH PARAM
================================= */

bot.onText(/\/start (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const param = match[1];

  try {
    // ✅ Store user
    await User.findOneAndUpdate(
      { userId: msg.from.id },
      {
        userId: msg.from.id,
        username: msg.from.username,
        firstName: msg.from.first_name
      },
      { upsert: true }
    );

    const file = await File.findOne({ uniqueId: param });

    if (!file) {
      return bot.sendMessage(chatId, "Invalid or expired link.");
    }

    // ✅ Send video
    const sentMessage = await bot.sendVideo(chatId, file.fileId);

    // ✅ Auto delete after 10 minutes (600000 ms)
    setTimeout(async () => {
      try {
        await bot.deleteMessage(chatId, sentMessage.message_id);
      } catch (err) {
        console.log("Delete failed:", err.message);
      }
    }, 10 * 60 * 1000);

  } catch (err) {
    console.log(err);
  }
});


/* ===============================
   3️⃣ NORMAL START
================================= */

bot.onText(/\/start$/, async (msg) => {

  await User.findOneAndUpdate(
    { userId: msg.from.id },
    {
      userId: msg.from.id,
      username: msg.from.username,
      firstName: msg.from.first_name
    },
    { upsert: true }
  );

  bot.sendMessage(msg.chat.id, "Welcome to the bot!");
});


/* ===============================
   4️⃣ BROADCAST COMMAND
================================= */

bot.onText(/\/broadcast (.+)/, async (msg, match) => {

  if (msg.from.id !== ADMIN_ID) {
    return bot.sendMessage(msg.chat.id, "You are not allowed.");
  }

  const message = match[1];

  const users = await User.find();
  let success = 0;
  let failed = 0;

  for (let user of users) {
    try {
      await bot.sendMessage(user.userId, message);
      success++;

      // prevent rate limit
      await new Promise(r => setTimeout(r, 50));

    } catch (err) {

      // If user blocked bot → remove from DB
      if (err.response && err.response.statusCode === 403) {
        await User.deleteOne({ userId: user.userId });
      }

      failed++;
    }
  }

  bot.sendMessage(msg.chat.id,
    `✅ Broadcast Finished\n\nSent: ${success}\nFailed: ${failed}`
  );
});