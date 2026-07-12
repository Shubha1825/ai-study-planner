// ══════════════════════════════════════════════
//  AI STUDY PLANNER — script.js
//  Uses Pollinations AI — NO API KEY NEEDED
// ══════════════════════════════════════════════

function setLevel(btn, value) {
  document.querySelectorAll(".level-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("level").value = value;
}

function getDaysUntilExam(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exam = new Date(dateStr);
  return Math.ceil((exam - today) / (1000 * 60 * 60 * 24));
}

function buildPrompt(subject, syllabus, days, hoursPerDay, level) {
  const syllabusLine = syllabus.trim()
    ? `Key topics to cover: ${syllabus.trim()}.`
    : "Cover all important topics for this subject.";

  return `You are an expert study planner. Create a detailed day-by-day study plan.

Subject: ${subject}
${syllabusLine}
Days available: ${Math.min(days, 30)}
Study hours per day: ${hoursPerDay}
Student level: ${level}

Rules:
- Create exactly ${Math.min(days, 30)} day entries
- Each day: 2-4 specific actionable tasks fitting in ${hoursPerDay} hour(s)
- Day 1: basics and fundamentals
- Last 2 days: revision and practice tests

Respond ONLY in this JSON format, no markdown, no extra text:
{
  "subject": "${subject}",
  "totalDays": ${Math.min(days, 30)},
  "hoursPerDay": ${hoursPerDay},
  "level": "${level}",
  "plan": [
    {
      "day": 1,
      "focus": "Focus title here",
      "tasks": ["Task 1", "Task 2", "Task 3"]
    }
  ]
}`;
}

async function callAI(prompt) {
  const response = await fetch("https://text.pollinations.ai/openai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai",
      messages: [
        { role: "system", content: "You are a study planner. Respond with valid JSON only. No markdown, no explanation, no extra text." },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 4000
    })
  });

  if (!response.ok) throw new Error(`Connection error ${response.status} — check internet`);

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty response — please try again");
  return text;
}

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
    const taskItems = day.tasks.map(t => `<li>${t}</li>`).join("");
    block.innerHTML = `
      <div class="day-header">
        <span class="day-num">Day ${day.day}</span>
        <span class="day-title-text">${day.focus}</span>
      </div>
      <div class="day-body"><ul>${taskItems}</ul></div>
    `;
    body.appendChild(block);
  });
}

function copyPlan() {
  const text = document.getElementById("outputBody").innerText;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.querySelector(".copy-plan-btn");
    btn.textContent = "Copied!";
    setTimeout(() => btn.textContent = "Copy plan", 2000);
  });
}

function setLoading(on) {
  document.getElementById("btn-text").classList.toggle("hidden", on);
  document.getElementById("btn-loader").classList.toggle("hidden", !on);
  document.getElementById("generateBtn").disabled = on;
}
function showError(msg) {
  document.getElementById("errorMsg").textContent = msg;
  document.getElementById("errorCard").classList.remove("hidden");
}
function hideError() { document.getElementById("errorCard").classList.add("hidden"); }
function showOutput() { document.getElementById("outputCard").classList.remove("hidden"); }
function hideOutput() { document.getElementById("outputCard").classList.add("hidden"); }

async function generatePlan() {
  const subject     = document.getElementById("subject").value.trim();
  const syllabus    = document.getElementById("syllabus").value;
  const examDate    = document.getElementById("examDate").value;
  const hoursPerDay = parseInt(document.getElementById("hoursPerDay").value);
  const level       = document.getElementById("level").value;

  hideError();
  hideOutput();

  if (!subject)  { showError("Please enter a subject name."); return; }
  if (!examDate) { showError("Please select your exam date."); return; }

  const days = getDaysUntilExam(examDate);
  if (days <= 0) { showError("Exam date must be in the future."); return; }
  if (days > 90) { showError("Please pick a date within 90 days."); return; }

  setLoading(true);

  try {
    const rawText  = await callAI(buildPrompt(subject, syllabus, days, hoursPerDay, level));
    const cleaned  = rawText.replace(/```json|```/g, "").trim();
    const planData = JSON.parse(cleaned);

    document.getElementById("outputTitle").textContent =
      `${planData.subject} — ${planData.totalDays}-Day Plan`;
    document.getElementById("outputMeta").textContent =
      `${planData.hoursPerDay} hr${planData.hoursPerDay > 1 ? "s" : ""}/day · ${planData.level} level · ${planData.totalDays} days total`;

    renderPlan(planData);
    showOutput();
    setTimeout(() => {
      document.getElementById("outputCard").scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);

  } catch (err) {
    console.error(err);
    if (err.message.includes("JSON")) {
      showError("AI returned unexpected format — please try again.");
    } else {
      showError(err.message || "Something went wrong. Check internet and try again.");
    }
  } finally {
    setLoading(false);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("subject").addEventListener("keydown", e => {
    if (e.key === "Enter") generatePlan();
  });
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  document.getElementById("examDate").min = tomorrow.toISOString().split("T")[0];
});