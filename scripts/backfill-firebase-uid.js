// Backfill de firebaseUid para usuarios legacy.
//
// Dry-run por defecto:
//   node --env-file=.env scripts/backfill-firebase-uid.js
// Aplicar:
//   AUTH_BACKFILL_APPLY=true node --env-file=.env scripts/backfill-firebase-uid.js
//
// Requisitos:
//   - MONGO_URI (DB de la app)
//   - FIREBASE_SERVICE_ACCOUNT (JSON o base64)
//   - Índice uniq_firebase_uid ya creado
//   - Backup de users

import mongoose from "mongoose";
import admin from "firebase-admin";

const APPLY = process.env.AUTH_BACKFILL_APPLY === "true";
const BATCH = Number(process.env.AUTH_BACKFILL_BATCH ?? 200);
const MONGO_URI = process.env.MONGO_URI;
const RAW_SA = process.env.FIREBASE_SERVICE_ACCOUNT;

if (!MONGO_URI || !RAW_SA) {
  console.error("Faltan MONGO_URI o FIREBASE_SERVICE_ACCOUNT");
  process.exit(1);
}

const serviceAccount = JSON.parse(
  RAW_SA.trim().startsWith("{")
    ? RAW_SA
    : Buffer.from(RAW_SA, "base64").toString("utf8"),
);

if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
}

await mongoose.connect(MONGO_URI, { autoIndex: false });
const users = mongoose.connection.collection("users");

let lastId = null;
let scanned = 0;
let linked = 0;
let missing = 0;
let conflicts = 0;
let errors = 0;

for (;;) {
  const filter = {
    $and: [
      { $or: [{ firebaseUid: { $exists: false } }, { firebaseUid: null }] },
      ...(lastId ? [{ _id: { $gt: lastId } }] : []),
    ],
  };

  const batch = await users
    .find(filter, { projection: { _id: 1, email: 1 } })
    .sort({ _id: 1 })
    .limit(BATCH)
    .toArray();

  if (batch.length === 0) break;

  for (const user of batch) {
    scanned += 1;
    lastId = user._id;

    if (!user.email) {
      missing += 1;
      continue;
    }

    try {
      const firebaseUser = await admin.auth().getUserByEmail(user.email);

      const clash = await users.findOne(
        { firebaseUid: firebaseUser.uid, _id: { $ne: user._id } },
        { projection: { _id: 1 } },
      );

      if (clash) {
        conflicts += 1;
        console.warn("uid ya vinculado a otro _id", user._id.toString());
        continue;
      }

      if (APPLY) {
        await users.updateOne(
          {
            _id: user._id,
            $or: [{ firebaseUid: { $exists: false } }, { firebaseUid: null }],
          },
          { $set: { firebaseUid: firebaseUser.uid, updatedAt: new Date() } },
        );
      }

      linked += 1;
    } catch (err) {
      if (err?.code === "auth/user-not-found") {
        missing += 1;
      } else {
        errors += 1;
        console.error(
          "lookup_failed",
          user._id.toString(),
          err?.code ?? err?.name,
        );
      }
    }
  }

  console.log({ scanned, linked, missing, conflicts, errors });
}

await mongoose.disconnect();

console.log(APPLY ? "backfill_applied" : "backfill_dry_run", {
  scanned,
  linked,
  missing,
  conflicts,
  errors,
});
