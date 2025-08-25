// ================================
// GLOBAL VARIABLES
// ================================
let momNumber = localStorage.getItem("momNumber") || "";
let policeNumber = localStorage.getItem("policeNumber") || "";
let mediaRecorder;
let audioChunks = [];
let sirenAudio;

// ================================
// TOAST MESSAGE
// ================================
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerText = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add("show"), 100);
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 500);
  }, 2500);
}

// ================================
// SAVE NUMBERS
// ================================
function saveNumbers() {
  const mom = document.getElementById("momNumber").value.trim();
  const police = document.getElementById("policeNumber").value.trim();

  if (!/^\d{10}$/.test(mom) || !/^\d{10}$/.test(police)) {
    showToast("⚠️ Please enter valid 10-digit numbers!");
    return;
  }

  momNumber = mom;
  policeNumber = police;
  localStorage.setItem("momNumber", momNumber);
  localStorage.setItem("policeNumber", policeNumber);

  showToast("✅ Numbers saved successfully!");
  console.log("Saved:", momNumber, policeNumber);
}

// ================================
// SEND SOS VIA WHATSAPP
// ================================
function sendSOS(extraMessage = "") {
  if (!momNumber || !policeNumber) {
    showToast("⚠️ Please save numbers first!");
    return;
  }

  navigator.geolocation.getCurrentPosition((position) => {
    const lat = position.coords.latitude;
    const lon = position.coords.longitude;
    const message = `🚨 I am in trouble! 📍 Location: https://www.google.com/maps?q=${lat},${lon} ${extraMessage}`;

    window.open(`https://wa.me/${momNumber}?text=${encodeURIComponent(message)}`, "_blank");
    window.open(`https://wa.me/${policeNumber}?text=${encodeURIComponent(message)}`, "_blank");
  });
}

// ================================
// SIREN
// ================================
function playSiren() {
  if (sirenAudio && !sirenAudio.paused) return;
  sirenAudio = new Audio("siren.mp3");
  sirenAudio.loop = true;
  sirenAudio.play();
}

function stopSiren() {
  if (sirenAudio) {
    sirenAudio.pause();
    sirenAudio.currentTime = 0;
  }
}

// ================================
// RECORDING + UPLOAD TO FLASK
// ================================
async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];
    mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
    mediaRecorder.start();
    showToast("🎤 Recording started...");
  } catch (err) {
    showToast("❌ Microphone access denied!");
  }
}

function stopRecording() {
  if (!mediaRecorder) {
    showToast("⚠️ No recording in progress!");
    return;
  }

  mediaRecorder.stop();
  mediaRecorder.onstop = () => {
    const audioBlob = new Blob(audioChunks, { type: "audio/ogg; codecs=opus" });
    const formData = new FormData();
    formData.append("audio", audioBlob, "sos-recording.ogg");

    fetch("http://127.0.0.1:5000/upload", {
      method: "POST",
      body: formData
    })
      .then(res => res.json())
      .then(data => {
        console.log("Flask response:", data);
        sendSOS(`📎 Audio message: ${data.file_url}`);
      })
      .catch(err => {
        console.error("Upload error:", err);
        showToast("❌ Upload failed!");
      });
  };
}

// ================================
// SHAKE / FALL DETECTION
// ================================
let lastX, lastY, lastZ;
let moveCounter = 0;

window.addEventListener("devicemotion", function (event) {
  const acc = event.accelerationIncludingGravity;
  if (!acc) return;

  const x = acc.x;
  const y = acc.y;
  const z = acc.z;

  if (lastX !== null) {
    const deltaX = Math.abs(x - lastX);
    const deltaY = Math.abs(y - lastY);
    const deltaZ = Math.abs(z - lastZ);

    if (deltaX + deltaY + deltaZ > 25) {
      moveCounter++;
      if (moveCounter >= 3) {
        sendSOS("🚨 Triggered by shake/fall detection!");
        moveCounter = 0;
      }
    } else {
      moveCounter = 0;
    }
  }

  lastX = x;
  lastY = y;
  lastZ = z;
}, true);

// ================================
// BUTTON LISTENERS
// ================================
document.getElementById("sosBtn").addEventListener("click", () => {
  sendSOS();
});