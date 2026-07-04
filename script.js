// ══════════════════════════════════════════════
//  AI STUDY PLANNER — script.js
//  Replace YOUR_API_KEY_HERE with your real key
// ══════════════════════════════════════════════

const API_KEY = "YOUR_API_KEY_HERE";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

// ── Level selector ──
function setLevel(btn, value) {
  document.querySelectorAll(".level-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("level").value = value;
}

// ── Calculate days until exam ──
function getDaysUntilExam(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exam = new Date(dateStr);
  const diff = Math.ceil((exam - today) / (1000 * 60 * 60 * 24));
  return diff;
}

// ── Build the prompt sent to Gemini ──
function buildPrompt(subject, syllabus, days, hoursPerDay, level) {
  const syllabusLine = syllabus.trim()
    ? `Key topics to cover: ${syllabus.trim()}.`
    : "Cover all important topics for this subject.";

  return `You are an expert study planner. Create a detailed, realistic day-by-day study plan.

Subject: ${subject}
${syllabusLine}
Days available: ${days}
Study hours per day: ${hoursPerDay}
Student level: ${level}

IMPORTANT INSTRUCTIONS:
- Create exactly ${days} days (or fewer if ${days} > 30, cap at 30 days)
- Each day should have 2-4 specific tasks that fit in ${hoursPerDay} hour(s)
- Make tasks concrete and actionable, not vague
- Day 1 should start from basics/fundamentals
- Last 2 days should be revision and practice tests
- Keep tasks proportional to available hours

Respond ONLY in this exact JSON format, no other text:
{
  "subject": "${subject}",
  "totalDays": ${Math.min(days, 30)},
  "hoursPerDay": ${hoursPerDay},
  "level": "${level}",
  "plan": [
    {
      "day": 1,
      "focus": "Short focus title (5 words max)",
      "tasks": [
        "Specific task 1",
        "Specific task 2",
        "Specific task 3"
      ]
    }
  ]
}`;
}

// ── Render the plan into nice HTML day blocks ──
function renderPlan(data) {
  const body = document.getElementById("outputBody");
  body.innerHTML = "";

  if (!data.plan || !Array.isArray(data.plan)) {
    body.innerHTML = `<pre>${JSON.stringify(data, null, 2)}</pre>`;
    return;
  }

  data.plan.forEach(day => {
    const block = document.createElement("div");
    block.className = "day-block";

    const taskItems = day.tasks
      .map(t => `<li>${t}</li>`)
      .join("");

    block.innerHTML = `
      <div class="day-header">
        <span class="day-num">Day ${day.day}</span>
        <span class="day-title-text">${day.focus}</span>
      </div>
      <div class="day-body">
        <ul>${taskItems}</ul>
      </div>
    `;
    body.appendChild(block);
  });
}

// ── Copy plan as plain text ──
function copyPlan() {
  const body = document.getElementById("outputBody");
  const text = body.innerText;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.querySelector(".copy-plan-btn");
    btn.textContent = "Copied!";
    setTimeout(() => btn.textContent = "Copy plan", 2000);
  });
}

// ── Show / hide states ──
function setLoading(on) {
  const btn = document.getElementById("generateBtn");
  const btnText = document.getElementById("btn-text");
  const btnLoader = document.getElementById("btn-loader");
  btn.disabled = on;
  btnText.classList.toggle("hidden", on);
  btnLoader.classList.toggle("hidden", !on);
}

function showError(msg) {
  const el = document.getElementById("errorCard");
  document.getElementById("errorMsg").textContent = msg;
  el.classList.remove("hidden");
}

function hideError() {
  document.getElementById("errorCard").classList.add("hidden");
}

function showOutput() {
  document.getElementById("outputCard").classList.remove("hidden");
}

function hideOutput() {
  document.getElementById("outputCard").classList.add("hidden");
}

// ── MAIN: Generate plan ──
async function generatePlan() {
  // get values
  const subject = document.getElementById("subject").value.trim();
  const syllabus = document.getElementById("syllabus").value;
  const examDate = document.getElementById("examDate").value;
  const hoursPerDay = parseInt(document.getElementById("hoursPerDay").value);
  const level = document.getElementById("level").value;

  // validate
  hideError();
  hideOutput();

  if (!subject) {
    showError("Please enter a subject name.");
    return;
  }
  if (!examDate) {
    showError("Please select your exam date.");
    return;
  }

  const days = getDaysUntilExam(examDate);
  if (days <= 0) {
    showError("Exam date must be in the future. Please pick a future date.");
    return;
  }
  if (days > 90) {
    showError("Exam is more than 90 days away. Please enter a date within 90 days for a focused plan.");
    return;
  }

  // check API key
  if (API_KEY === "YOUR_API_KEY_HERE") {
    showError("You forgot to add your API key! Open script.js and replace YOUR_API_KEY_HERE with your real Gemini API key.");
    return;
  }

  setLoading(true);

  try {
    const prompt = buildPrompt(subject, syllabus, days, hoursPerDay, level);

    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 4096,
        }
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || `API error ${response.status}`);
    }

    const result = await response.json();
    const rawText = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) throw new Error("Empty response from Gemini. Try again.");

    // parse JSON from response (strip markdown code fences if present)
    const cleaned = rawText.replace(/```json|```/g, "").trim();
    const planData = JSON.parse(cleaned);

    // update output header
    document.getElementById("outputTitle").textContent = `${planData.subject} — ${planData.totalDays}-Day Plan`;
    document.getElementById("outputMeta").textContent =
      `${planData.hoursPerDay} hr${planData.hoursPerDay > 1 ? "s" : ""}/day · ${planData.level} level · ${planData.totalDays} days total`;

    // render
    renderPlan(planData);
    showOutput();

    // smooth scroll to output
    setTimeout(() => {
      document.getElementById("outputCard").scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);

  } catch (err) {
    console.error(err);
    if (err.message.includes("API_KEY_INVALID") || err.message.includes("API key")) {
      showError("Invalid API key. Double-check you copied the full key from aistudio.google.com.");
    } else if (err.message.includes("JSON")) {
      showError("Gemini returned an unexpected format. Try again — it usually works on the second attempt.");
    } else {
      showError(err.message || "Something went wrong. Check your internet connection and try again.");
    }
  } finally {
    setLoading(false);
  }
}

// ── Allow Enter key on subject input ──
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("subject").addEventListener("keydown", e => {
    if (e.key === "Enter") generatePlan();
  });

  // set min date to tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  document.getElementById("examDate").min = tomorrow.toISOString().split("T")[0];
});