import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import * as admin from "firebase-admin";
import * as functions from "firebase-functions";

admin.initializeApp();
const db = admin.firestore();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

const TWITTER_BEARER = functions.config().twitter?.bearer || "";
const TWITTER_USERNAME = functions.config().twitter?.username || "NEXOCASH";

async function getTwitterUserId(username) {
  const url = `https://api.twitter.com/2/users/by/username/${username}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TWITTER_BEARER}` }
  });
  const json = await res.json();
  return json?.data?.id;
}

async function fetchLatestTweets(userId) {
  const url = `https://api.twitter.com/2/users/${userId}/tweets?max_results=5`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TWITTER_BEARER}` }
  });
  const json = await res.json();
  return json?.data || [];
}

async function fetchAndSave() {
  const userId = await getTwitterUserId(TWITTER_USERNAME);
  const tweets = await fetchLatestTweets(userId);

  const links = {};
  tweets.forEach((t, i) => {
    links[`twitter${i + 1}`] =
      `https://twitter.com/${TWITTER_USERNAME}/status/${t.id}`;
  });

  await db.doc("settings/links").set({ links }, { merge: true });

  return links;
}

app.post("/fetchTwitter", async (req, res) => {
  try {
    const result = await fetchAndSave();
    res.json({ ok: true, result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

export const api = functions.https.onRequest(app);
