const express = require("express");
const bodyParser = require("body-parser");
const multer = require("multer");
const AdmZip = require("adm-zip");
const fs = require("fs");
const axios = require("axios");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: "10mb" }));
app.use(express.static("public"));

const upload = multer({ dest: "uploads/" });
const VERCEL_API = "https://api.vercel.com/v13";
const VERCEL_TOKEN = process.env.fCZtWRy3MN660TmjrADuJYdq;

// === Deploy endpoint ===
app.post("/deploy", upload.single("file"), async (req, res) => {
  const name = req.body.name?.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 50);
  if (!name) return res.status(400).json({ error: "Nama project harus diisi." });
  if (!req.file) return res.status(400).json({ error: "File belum diupload." });

  try {
    // 🔍 Cek project sudah ada belum
    const check = await axios.get(`${VERCEL_API}/projects/${name}`, {
      headers: { Authorization: `Bearer ${VERCEL_TOKEN}` },
      validateStatus: () => true,
    });
    if (check.status === 200)
      return res.status(400).json({ error: `Nama '${name}' sudah digunakan.` });

    // 🧱 Buat project baru
    await axios.post(
      `${VERCEL_API}/projects`,
      { name },
      { headers: { Authorization: `Bearer ${VERCEL_TOKEN}` } }
    );

    // 📦 Siapkan file
    let files = [];
    const filepath = req.file.path;

    if (req.file.originalname.endsWith(".zip")) {
      // Ekstrak ZIP
      const zip = new AdmZip(filepath);
      const entries = zip.getEntries();
      for (const entry of entries) {
        if (!entry.isDirectory) {
          files.push({
            file: entry.entryName,
            data: entry.getData().toString("base64"),
            encoding: "base64",
          });
        }
      }
    } else {
      // File HTML tunggal
      const data = fs.readFileSync(filepath);
      files.push({
        file: "index.html",
        data: data.toString("base64"),
        encoding: "base64",
      });
    }

    // 🚀 Deploy ke Vercel
    await axios.post(
      `${VERCEL_API}/deployments`,
      { name, files, target: "production" },
      { headers: { Authorization: `Bearer ${VERCEL_TOKEN}` } }
    );

    fs.unlinkSync(req.file.path); // hapus file upload sementara

    res.json({ url: `https://${name}.vercel.app` });
  } catch (err) {
    console.error(err.response?.data || err.message);
    res
      .status(500)
      .json({ error: err.response?.data?.error?.message || "Gagal deploy ke Vercel." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server berjalan di port ${PORT}`));