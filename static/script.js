/* =========================================================
   Yatrik Multiagent Travel Planner — Configuration & Logic
   ========================================================= */

const CONFIG = {
    API_ENDPOINT: "/api/travel",
    THREAD_STORAGE_KEY: "travel_thread_id",
    CHECKLIST_STORAGE_KEY: "yatrik_checklist_state",
    PDF_FILENAME: "yatrik-travel-plan.pdf",
    STEP_INTERVAL_MS: 2600
};

/* Curated Destination Photos for the Interactive Brochure / PDF */
const DESTINATION_MEDIA = {
    japan: {
        title: "Japan Escape",
        hero: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1400&q=80",
        gallery: [
            { label: "Tokyo Skyline", url: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=700&q=80" },
            { label: "Mount Fuji", url: "https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?auto=format&fit=crop&w=700&q=80" },
            { label: "Kyoto Streets", url: "https://images.unsplash.com/photo-1492571350019-22de08371fd3?auto=format&fit=crop&w=700&q=80" }
        ]
    },
    dubai: {
        title: "Dubai Getaway",
        hero: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1400&q=80",
        gallery: [
            { label: "Burj Khalifa", url: "https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=700&q=80" },
            { label: "Desert Safari", url: "https://images.unsplash.com/photo-1451337516015-6b6e9a44a8a3?auto=format&fit=crop&w=700&q=80" },
            { label: "Dubai Marina", url: "https://images.unsplash.com/photo-1582672060674-bc2bd808a8b5?auto=format&fit=crop&w=700&q=80" }
        ]
    },
    thailand: {
        title: "Thailand Adventure",
        hero: "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=1400&q=80",
        gallery: [
            { label: "Phi Phi Islands", url: "https://images.unsplash.com/photo-1537956965359-7573183d1f57?auto=format&fit=crop&w=700&q=80" },
            { label: "Bangkok Nightlife", url: "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=700&q=80" },
            { label: "Golden Temples", url: "https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=700&q=80" }
        ]
    },
    europe: {
        title: "Europe Journey",
        hero: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1400&q=80",
        gallery: [
            { label: "Swiss Alps", url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=700&q=80" },
            { label: "Historic Streets", url: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=700&q=80" },
            { label: "Scenic Lakes", url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=700&q=80" }
        ]
    },
    default: {
        title: "Your Custom Travel Plan",
        hero: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1400&q=80",
        gallery: [
            { label: "Flights & Routes", url: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=700&q=80" },
            { label: "Stays & Comfort", url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=700&q=80" },
            { label: "Local Experiences", url: "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=700&q=80" }
        ]
    }
};

const DEFAULT_CHECKLIST = [
    "Passport & Visa Check",
    "Book Flight Tickets",
    "Confirm Hotel Stays",
    "Travel Insurance",
    "Airport Transfer Plan",
    "Local SIM / eSIM Ready"
];

let currentThreadId = localStorage.getItem(CONFIG.THREAD_STORAGE_KEY) || null;
let latestAnswerMarkdown = "";
let latestPromptText = "";
let progressTimer = null;
let currentStepIndex = 0;

/* ---------------- Page Load Preloader ---------------- */
window.addEventListener("load", () => {
    const preloader = document.getElementById("yatrikPreloader");
    if (!preloader) return;

    setTimeout(() => {
        preloader.classList.add("fade-out");
        setTimeout(() => preloader.remove(), 700);
    }, 1100);
});

/* ---------------- Initialization ---------------- */
document.addEventListener("DOMContentLoaded", () => {
    const input = document.getElementById("userInput");
    const charCount = document.getElementById("charCount");

    if (input && charCount) {
        input.addEventListener("input", () => {
            charCount.textContent = `${input.value.length} chars`;
        });
    }

    // Ctrl + Enter / Cmd + Enter shortcut
    document.addEventListener("keydown", (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            sendMessage();
        }
    });
});

/* ---------------- UI Helpers ---------------- */
function setPrompt(text) {
    const input = document.getElementById("userInput");
    const charCount = document.getElementById("charCount");

    input.value = text;
    if (charCount) {
        charCount.textContent = `${text.length} chars`;
    }

    input.focus();
    input.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetThread() {
    currentThreadId = null;
    latestAnswerMarkdown = "";
    latestPromptText = "";
    localStorage.removeItem(CONFIG.THREAD_STORAGE_KEY);

    document.getElementById("userInput").value = "";
    document.getElementById("charCount").textContent = "0 chars";
    document.getElementById("resultSection").classList.add("hidden");
    hideError();

    showToast("Started a fresh trip session.");
}

function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.remove("hidden");

    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => toast.classList.add("hidden"), 2200);
}

function showError(message) {
    const errorBox = document.getElementById("errorBox");
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
}

function hideError() {
    const errorBox = document.getElementById("errorBox");
    errorBox.classList.add("hidden");
    errorBox.textContent = "";
}

function setLoading(isLoading) {
    const sendBtn = document.getElementById("sendBtn");
    const btnContent = document.getElementById("btnContent");
    const btnLoader = document.getElementById("btnLoader");

    sendBtn.disabled = isLoading;

    if (isLoading) {
        btnContent.classList.add("hidden");
        btnLoader.classList.remove("hidden");
        startAgentProgress();
    } else {
        btnContent.classList.remove("hidden");
        btnLoader.classList.add("hidden");
        stopAgentProgress();
    }
}

/* ---------------- Multi-Agent Progress Stepper ---------------- */
function startAgentProgress() {
    const container = document.getElementById("agentProgress");
    const fill = document.getElementById("progressFill");
    const steps = document.querySelectorAll(".agent-step");

    currentStepIndex = 0;
    container.classList.remove("hidden");
    fill.style.width = "18%";

    steps.forEach((step, idx) => {
        step.classList.remove("done", "active");
        if (idx === 0) step.classList.add("active");
    });

    clearInterval(progressTimer);
    progressTimer = setInterval(() => {
        if (currentStepIndex < steps.length - 1) {
            steps[currentStepIndex].classList.remove("active");
            steps[currentStepIndex].classList.add("done");
            currentStepIndex++;
            steps[currentStepIndex].classList.add("active");
            fill.style.width = `${Math.min(90, 22 + currentStepIndex * 23)}%`;
        }
    }, CONFIG.STEP_INTERVAL_MS);
}

function stopAgentProgress() {
    clearInterval(progressTimer);
    const container = document.getElementById("agentProgress");
    const fill = document.getElementById("progressFill");
    const steps = document.querySelectorAll(".agent-step");

    fill.style.width = "100%";
    steps.forEach((s) => {
        s.classList.remove("active");
        s.classList.add("done");
    });

    setTimeout(() => container.classList.add("hidden"), 450);
}

/* ---------------- Destination & Metadata Extraction ---------------- */
function detectDestination(text) {
    const lower = text.toLowerCase();
    if (lower.includes("japan") || lower.includes("tokyo") || lower.includes("kyoto") || lower.includes("osaka")) return DESTINATION_MEDIA.japan;
    if (lower.includes("dubai") || lower.includes("uae") || lower.includes("abu dhabi")) return DESTINATION_MEDIA.dubai;
    if (lower.includes("thailand") || lower.includes("bangkok") || lower.includes("phuket") || lower.includes("krabi")) return DESTINATION_MEDIA.thailand;
    if (lower.includes("europe") || lower.includes("swiss") || lower.includes("paris") || lower.includes("italy")) return DESTINATION_MEDIA.europe;
    return DESTINATION_MEDIA.default;
}

function extractTripStats(prompt, answer) {
    const combined = `${prompt}\n${answer}`;
    const durationMatch = combined.match(/(\d+)\s*(?:day|days|night|nights)/i);
    const budgetMatch = combined.match(/under\s*([^\.,\n]{2,25})/i);

    return {
        duration: durationMatch ? `${durationMatch[1]} Days` : "Flexible",
        budget: budgetMatch ? budgetMatch[1].trim() : "Custom",
        generatedOn: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    };
}

/* ---------------- Build Interactive Brochure ---------------- */
function buildInteractiveBrochure(answer, threadId) {
    const media = detectDestination(`${latestPromptText} ${answer}`);
    const stats = extractTripStats(latestPromptText, answer);
    const pdfContent = document.getElementById("pdfContent");

    pdfContent.classList.add("interactive-brochure");

    const rawHtml = typeof marked !== "undefined" ? marked.parse(answer) : `<p>${answer.replace(/\n/g, "<br>")}</p>`;
    const temp = document.createElement("div");
    temp.innerHTML = rawHtml;

    let introHtml = "";
    const sections = [];
    let currentSection = null;

    Array.from(temp.children).forEach((node) => {
        if (node.tagName === "H2") {
            if (currentSection) sections.push(currentSection);
            currentSection = { title: node.innerText, body: "" };
        } else if (currentSection) {
            currentSection.body += node.outerHTML;
        } else {
            introHtml += node.outerHTML;
        }
    });
    if (currentSection) sections.push(currentSection);

    const savedChecks = JSON.parse(localStorage.getItem(CONFIG.CHECKLIST_STORAGE_KEY) || "{}");
    const checklistHtml = DEFAULT_CHECKLIST.map((item, idx) => {
        const key = `${threadId}_${idx}`;
        const checked = !!savedChecks[key];
        return `
            <label class="check-item ${checked ? "checked" : ""}">
                <input type="checkbox" data-check-key="${key}" ${checked ? "checked" : ""} onchange="toggleChecklistItem(this)" />
                <span>${item}</span>
            </label>
        `;
    }).join("");

    const galleryHtml = media.gallery.map((img) => `
        <div class="gallery-photo">
            <img src="${img.url}" alt="${img.label}" crossorigin="anonymous" loading="eager" />
            <span class="gallery-caption">${img.label}</span>
        </div>
    `).join("");

    const accordionsHtml = sections.length
        ? `
            <div class="section-controls">
                <button type="button" class="mini-btn" onclick="setAllAccordions(true)">Expand All</button>
                <button type="button" class="mini-btn" onclick="setAllAccordions(false)">Collapse All</button>
            </div>
            ${sections.map((sec, idx) => `
                <div class="day-accordion ${idx < 2 ? "open" : ""}">
                    <button type="button" class="day-accordion-header" onclick="toggleAccordion(this)">
                        <span>${sec.title}</span>
                        <span class="chevron">▼</span>
                    </button>
                    <div class="day-accordion-body result-box">${sec.body}</div>
                </div>
            `).join("")}
        `
        : `<div class="result-box">${rawHtml}</div>`;

    pdfContent.innerHTML = `
        <div class="brochure-hero" style="background-image: url('${media.hero}');">
            <div class="brochure-hero-content">
                <span class="brochure-kicker">Yatrik Multiagent Travel Planner</span>
                <h1>${media.title}</h1>
                <div class="brochure-meta">Generated ${stats.generatedOn} · Thread ${String(threadId).slice(0, 8)}</div>
            </div>
        </div>

        <div class="brochure-body">
            <div class="trip-stats-grid">
                <div class="trip-stat-card">
                    <div class="trip-stat-label">Destination</div>
                    <div class="trip-stat-value">${media.title.split(" ")[0]}</div>
                </div>
                <div class="trip-stat-card">
                    <div class="trip-stat-label">Duration</div>
                    <div class="trip-stat-value">${stats.duration}</div>
                </div>
                <div class="trip-stat-card">
                    <div class="trip-stat-label">Budget Target</div>
                    <div class="trip-stat-value">${stats.budget}</div>
                </div>
                <div class="trip-stat-card">
                    <div class="trip-stat-label">Prepared By</div>
                    <div class="trip-stat-value">Yatrik AI Agents</div>
                </div>
            </div>

            <div class="photo-gallery-strip">${galleryHtml}</div>

            ${introHtml ? `<div class="result-box" style="margin-bottom: 20px;">${introHtml}</div>` : ""}

            ${accordionsHtml}

            <div class="trip-checklist-box">
                <h3>Pre-Trip Interactive Checklist</h3>
                <div class="checklist-grid">${checklistHtml}</div>
            </div>

            <div class="brochure-footer">
                <span>Yatrik Multiagent Travel Planner</span>
                <span>Prices & availability may change — verify before booking.</span>
            </div>
        </div>
    `;
}

function toggleAccordion(btn) {
    btn.closest(".day-accordion").classList.toggle("open");
}

function setAllAccordions(open) {
    document.querySelectorAll(".day-accordion").forEach((el) => {
        el.classList.toggle("open", open);
    });
}

function toggleChecklistItem(checkbox) {
    const key = checkbox.dataset.checkKey;
    const label = checkbox.closest(".check-item");
    label.classList.toggle("checked", checkbox.checked);

    const saved = JSON.parse(localStorage.getItem(CONFIG.CHECKLIST_STORAGE_KEY) || "{}");
    saved[key] = checkbox.checked;
    localStorage.setItem(CONFIG.CHECKLIST_STORAGE_KEY, JSON.stringify(saved));
}

/* ---------------- Show Result ---------------- */
function showResult(answer, threadId) {
    latestAnswerMarkdown = answer;

    const resultSection = document.getElementById("resultSection");
    const threadInfo = document.getElementById("threadInfo");

    buildInteractiveBrochure(answer, threadId);

    if (threadInfo) threadInfo.textContent = `Thread ID: ${threadId}`;
    resultSection.classList.remove("hidden");

    setTimeout(() => {
        resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
}

/* ---------------- API Call ---------------- */
async function sendMessage() {
    hideError();

    const input = document.getElementById("userInput");
    const message = input.value.trim();

    if (!message) {
        showError("Please enter your travel request first.");
        input.focus();
        return;
    }

    latestPromptText = message;
    setLoading(true);

    try {
        const response = await fetch(CONFIG.API_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: message,
                thread_id: currentThreadId
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || "Something went wrong.");
        }

        currentThreadId = data.thread_id;
        localStorage.setItem(CONFIG.THREAD_STORAGE_KEY, currentThreadId);

        showResult(data.answer, data.thread_id);
        showToast("Interactive travel brochure ready!");
    } catch (error) {
        showError(error.message || "Failed to connect to Yatrik Multiagent Travel Planner backend.");
    } finally {
        setLoading(false);
    }
}

/* ---------------- Copy & PDF Export ---------------- */
function copyResult() {
    if (!latestAnswerMarkdown) {
        showError("No travel plan available to copy.");
        return;
    }

    navigator.clipboard.writeText(latestAnswerMarkdown)
        .then(() => {
            const copyBtn = document.querySelector(".copy-btn span");
            if (copyBtn) {
                const oldText = copyBtn.textContent;
                copyBtn.textContent = "Copied!";
                setTimeout(() => (copyBtn.textContent = oldText), 1400);
            }
            showToast("Copied itinerary to clipboard!");
        })
        .catch(() => showError("Could not copy result."));
}

function downloadPDF() {
    const pdfContent = document.getElementById("pdfContent");
    if (!latestAnswerMarkdown || !pdfContent) {
        showError("No travel plan available to download.");
        return;
    }

    const downloadBtn = document.querySelector(".download-btn");
    const label = downloadBtn.querySelector("span") || downloadBtn;
    const oldText = label.textContent;

    label.textContent = "Building PDF...";
    downloadBtn.disabled = true;

    const previouslyClosed = Array.from(document.querySelectorAll(".day-accordion:not(.open)"));
    previouslyClosed.forEach((el) => el.classList.add("open"));
    pdfContent.classList.add("pdf-exporting");

    const options = {
        margin: 0.25,
        filename: CONFIG.PDF_FILENAME,
        image: { type: "jpeg", quality: 0.96 },
        html2canvas: {
            scale: 2,
            useCORS: true,
            allowTaint: false,
            backgroundColor: "#ffffff"
        },
        jsPDF: {
            unit: "in",
            format: "a4",
            orientation: "portrait"
        },
        pagebreak: { mode: ["avoid-all", "css", "legacy"] }
    };

    html2pdf()
        .set(options)
        .from(pdfContent)
        .save()
        .then(() => showToast("Magazine PDF downloaded!"))
        .catch(() => showError("Could not download PDF."))
        .finally(() => {
            pdfContent.classList.remove("pdf-exporting");
            previouslyClosed.forEach((el) => el.classList.remove("open"));
            label.textContent = oldText;
            downloadBtn.disabled = false;
        });
}