// Ejecutar con un usuario con privilegios de creación de índices:
//   mongosh "$MONGO_ADMIN_URI" scripts/migrate-auth-indexes.js
//
// Idempotente: createIndex con el mismo nombre/opciones no hace nada.
//
// Antes de ejecutar, revisa `users.getIndexes()`. Si existe un índice
// `firebaseUid_1` NO parcial (de un intento anterior), hay que eliminarlo:
//   users.dropIndex("firebaseUid_1")
// Si el TTL de activity_logs ya existe con otro valor, se cambia con collMod:
//   db.runCommand({ collMod: "activity_logs",
//     index: { name: "ttl_activity_createdAt",
//              expireAfterSeconds: ttlDays * 86400 } })

const ttlDays = Number(process.env.AUTH_ACTIVITY_TTL_DAYS ?? 180);

if (!Number.isFinite(ttlDays) || ttlDays <= 0) {
  throw new Error("AUTH_ACTIVITY_TTL_DAYS inválido");
}

const users = db.getCollection("users");
const activity = db.getCollection("activity_logs");

// Unique parcial: imprescindible antes de cualquier backfill concurrente.
users.createIndex(
  { firebaseUid: 1 },
  {
    unique: true,
    partialFilterExpression: { firebaseUid: { $type: "string" } },
    name: "uniq_firebase_uid",
  },
);

// Ya existe en el schema (Mongoose la nombra `email_1`), pero se asegura en
// entornos nuevos. No forzar un nombre distinto: MongoDB rechaza el mismo
// patrón con otro nombre.
users.createIndex({ email: 1 }, { unique: true });

activity.createIndex(
  { firebaseUid: 1, createdAt: -1 },
  { name: "activity_firebaseUid_createdAt" },
);

activity.createIndex(
  { userId: 1, createdAt: -1 },
  { name: "activity_userId_createdAt" },
);

activity.createIndex(
  { createdAt: 1 },
  {
    expireAfterSeconds: ttlDays * 24 * 60 * 60,
    name: "ttl_activity_createdAt",
  },
);

printjson({
  ok: true,
  users: users.getIndexes().map((i) => i.name),
  activity: activity.getIndexes().map((i) => i.name),
});
