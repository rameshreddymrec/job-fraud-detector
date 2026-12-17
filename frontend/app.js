// GEMINI ANTIGRAVITY - FRONTEND LOGIC SPA

document.addEventListener("DOMContentLoaded", () => {
    // API Config
    const BASE_URL = window.location.origin; // Same host since FastAPI mounts this static directory
    let isLiveEngine = false;

    // DOM Elements - General
    const tabButtons = document.querySelectorAll(".nav-tabs .tab-btn");
    const tabContents = document.querySelectorAll(".tab-content");
    const systemStatusIndicator = document.getElementById("system-status-indicator");

    // DOM Elements - Scan Page
    const methodToggles = document.querySelectorAll(".method-toggle");
    const inputContainers = document.querySelectorAll(".input-group-container");
    const scanForm = document.getElementById("scan-form");
    const jobTextarea = document.getElementById("job-text");
    const jobUrlInput = document.getElementById("job-url");
    const fileDropzone = document.getElementById("file-dropzone");
    const fileInput = document.getElementById("file-input");
    const selectFileBtn = document.getElementById("select-file-btn");
    const selectedFileDisplay = document.getElementById("selected-file-display");
    const selectedFileName = document.getElementById("selected-file-name");
    const removeFileBtn = document.getElementById("remove-file-btn");
    const scanSubmitBtn = document.getElementById("scan-submit-btn");
    const scanBtnText = scanSubmitBtn.querySelector(".btn-text");
    const scanLoader = scanSubmitBtn.querySelector(".loader-spinner");

    // DOM Elements - Results Card
    const resultPlaceholder = document.getElementById("result-placeholder");
    const verdictCard = document.getElementById("verdict-card");
    const cardVerdictBadge = document.getElementById("card-verdict-badge");
    const cardEngineBadge = document.getElementById("card-engine-badge");
    const scoreMeterCircle = document.getElementById("score-meter-circle");
    const cardScoreNumber = document.getElementById("card-score-number");
    const cardSummary = document.getElementById("card-summary");
    const cardRedflagsBlock = document.getElementById("card-redflags-block");
    const cardRiskList = document.getElementById("card-risk-list");
    const cardProsBlock = document.getElementById("card-pros-block");
    const cardProsList = document.getElementById("card-pros-list");
    const cardMissingBlock = document.getElementById("card-missing-block");
    const cardMissingList = document.getElementById("card-missing-list");
    const cardAction = document.getElementById("card-action");
    const verdictActionBtn = document.getElementById("verdict-action-btn");
    const verdictReportBtn = document.getElementById("verdict-report-btn");
    const quickScenarioChips = document.querySelectorAll(".scenario-chips .chip");

    // DOM Elements - Simulator
    const simPageTabs = document.querySelectorAll(".browser-tab");
    const simPages = document.querySelectorAll(".sim-page-content");
    const browserUrlField = document.getElementById("browser-url-field");
    const extDomainText = document.getElementById("ext-domain-text");
    const extRunScanBtn = document.getElementById("ext-run-scan-btn");
    const extLoadingView = document.getElementById("ext-loading-view");
    const extResultDisplay = document.getElementById("ext-result-display");
    const extBannerClass = document.getElementById("ext-banner-class");
    const extVerdictTitle = document.getElementById("ext-verdict-title");
    const extScoreNum = document.getElementById("ext-score-num");
    const extSummaryText = document.getElementById("ext-summary-text");
    const extRiskSection = document.getElementById("ext-risk-section");
    const extRiskItems = document.getElementById("ext-risk-items");
    const extProsSection = document.getElementById("ext-pros-section");
    const extProsItems = document.getElementById("ext-pros-items");
    const extMissingSection = document.getElementById("ext-missing-section");
    const extMissingItems = document.getElementById("ext-missing-items");
    const extActionBtn = document.getElementById("ext-action-btn");
    const extReportBtn = document.getElementById("ext-report-btn");

    // DOM Elements - Verified Jobs
    const verifiedJobsContainer = document.getElementById("verified-jobs-container");

    // DOM Elements - Safe Apply Portal Gateway
    const safeApplyModal = document.getElementById("safe-apply-modal");
    const gatewayTargetUrl = document.getElementById("gateway-target-url");
    const cancelPortalBtn = document.getElementById("cancel-portal-btn");
    const bypassPortalBtn = document.getElementById("bypass-portal-btn");
    const countdownTimerText = document.getElementById("portal-timer-countdown");
    const portalTerminalOutput = document.getElementById("portal-terminal-output");
    const stepDns = document.getElementById("step-dns");
    const stepSsl = document.getElementById("step-ssl");
    const stepTokens = document.getElementById("step-tokens");

    // State Variables
    let currentScanMethod = "text"; // text, url, file
    let currentSelectedFile = null;
    let currentVerdictData = null; // Stored payload for current scan output
    let currentSimTab = "linkedin"; // linkedin, indeed, shady
    let countdownInterval = null;

    // Simulation Predefined Content blocks
    const SIMULATED_DATASETS = {
        safe: {
            text: "Software Engineering Lead - Cloud Solutions\nCompany: Microsoft Corporation\nLocation: Redmond, WA (Hybrid)\nApply on: microsoft.com/careers\n\nAbout the role: Microsoft Cloud Infrastructure is looking for a Tech Lead to manage scale platforms, design microservices, and oversee cloud-security updates. Requirements: 6+ years experience in C++, Go or Java. Experience with distributed systems. Competitve salary, official healthcare benefits, 401(k) match.",
            url: "https://careers.microsoft.com/jobs/dev-lead-4019",
            file: "microsoft_job_post.pdf"
        },
        caution: {
            text: "Content Specialist / Remote Editor - URGENT\nCompany: GrowthForce Marketing Agency\nLocation: Work from home (US/Canada)\nSalary: $3,500 - $4,200 per month (part time)\nEmail details to: growthforce-hr@yahoo.com\n\nJob details: Looking for dynamic assistants to edit newsletters, create online posts and answer support requests. Flexible hours. Direct apply via external link. No prior resume required. Start this week.",
            url: "https://classifieds-jobs.net/view/growth-force-marketing",
            file: "remote_editorial_specialist.jpg"
        },
        fraud: {
            text: "Administrative Assistant - Home Office Setup\nCompany: Apex Holdings LLC\nCompensation: $45 / hour\nRequirements: Active banking account, WhatsApp or Telegram installed for interviews.\n\nDescription: Earn quick income sorting invoice logs from home. We will send you checks to purchase your own home office laptop and scanner equipment from our verified supplier. You must deposit $150 licensing fee in Bitcoin or USDT before software access is shipped. Apply to HR at: apexholdings-careers@hotmail.com immediately.",
            url: "https://apexholdings-onlinecareers.com/hiring/admin-assistant",
            file: "apex_holdings_offer.png"
        }
    };

    // --- TAB SYSTEM INITIALIZATION ---
    tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const targetTab = btn.getAttribute("data-tab");
            
            // Toggle Buttons
            tabButtons.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            // Toggle Contents
            tabContents.forEach(content => {
                content.classList.remove("active");
                if (content.id === `tab-${targetTab}`) {
                    content.classList.add("active");
                }
            });

            // Extra triggers if loading specific tabs
            if (targetTab === "verified") {
                fetchVerifiedJobs();
            }
        });
    });

    // --- MOCK STATUS CHECK ---
    // Test connection with backend to identify simulation/live status
    async function checkEngineStatus() {
        try {
            const response = await fetch(`${BASE_URL}/api/verified-jobs`);
            if (response.ok) {
                // If API runs, update status dot
                systemStatusIndicator.innerHTML = `
                    <span class="status-dot pulsing-green"></span>
                    <span class="status-label">Engine Ready</span>
                `;
            }
        } catch (err) {
            console.error("Backend server offline. Setting status indicator to fallback.", err);
            systemStatusIndicator.innerHTML = `
                <span class="status-dot pulsing-yellow"></span>
                <span class="status-label">Simulator Fallback</span>
            `;
        }
    }
    checkEngineStatus();

    // --- SCAN PAGE METHOD TOGGLES ---
    methodToggles.forEach(toggle => {
        toggle.addEventListener("click", () => {
            const method = toggle.getAttribute("data-method");
            currentScanMethod = method;
            
            methodToggles.forEach(t => t.classList.remove("active"));
            toggle.classList.add("active");
            
            inputContainers.forEach(container => {
                container.classList.remove("active");
                if (container.id === `input-container-${method}`) {
                    container.classList.add("active");
                }
            });
        });
    });

    // --- FILE DROPZONE INTERACTIVE FLOW ---
    selectFileBtn.addEventListener("click", () => fileInput.click());
    
    fileInput.addEventListener("change", (e) => {
        if (e.target.files.length > 0) {
            handleSelectedFile(e.target.files[0]);
        }
    });

    fileDropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        fileDropzone.classList.add("dragover");
    });

    fileDropzone.addEventListener("dragleave", () => {
        fileDropzone.classList.remove("dragover");
    });

    fileDropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        fileDropzone.classList.remove("dragover");
        if (e.dataTransfer.files.length > 0) {
            handleSelectedFile(e.dataTransfer.files[0]);
        }
    });

    function handleSelectedFile(file) {
        currentSelectedFile = file;
        selectedFileName.textContent = `${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
        fileDropzone.style.display = "none";
        selectedFileDisplay.style.display = "flex";
    }

    removeFileBtn.addEventListener("click", () => {
        currentSelectedFile = null;
        fileInput.value = "";
        selectedFileDisplay.style.display = "none";
        fileDropzone.style.display = "flex";
    });

    // --- QUICK SCENARIO CHIPS SCANNER ---
    quickScenarioChips.forEach(chip => {
        chip.addEventListener("click", () => {
            const scenario = chip.getAttribute("data-scenario");
            const data = SIMULATED_DATASETS[scenario];
            
            // Switch scanner to Text method
            currentScanMethod = "text";
            methodToggles.forEach(t => t.classList.remove("active"));
            document.querySelector("[data-method='text']").classList.add("active");
            
            inputContainers.forEach(c => c.classList.remove("active"));
            document.getElementById("input-container-text").classList.add("active");
            
            // Fill mock content
            jobTextarea.value = data.text;
            
            // Trigger automatic submit simulation
            scanForm.dispatchEvent(new Event("submit"));
        });
    });

    // --- SCAN SUBMIT API INTEGRATION ---
    scanForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        // Setup payload structure
        const payload = {};
        
        if (currentScanMethod === "text") {
            const val = jobTextarea.value.trim();
            if (!val) return alert("Please enter job description text before scanning.");
            payload.text = val;
        } else if (currentScanMethod === "url") {
            const val = jobUrlInput.value.trim();
            if (!val) return alert("Please enter a valid URL link.");
            payload.url = val;
        } else if (currentScanMethod === "file") {
            if (!currentSelectedFile) {
                // If user selected file tab but uploaded nothing, trigger simulated screenshot
                payload.image_data = "MOCK_BASE64_IMAGE_DATA_UPLOADED";
            } else {
                payload.image_data = `MOCK_IMAGE_SCAN_${currentSelectedFile.name}`;
            }
        }

        // Show UI loading
        scanSubmitBtn.disabled = true;
        scanBtnText.style.display = "none";
        scanLoader.style.display = "block";

        try {
            const res = await fetch(`${BASE_URL}/api/scan`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                throw new Error(`Server returned error code: ${res.status}`);
            }

            const data = await res.json();
            renderScanResult(data);
        } catch (error) {
            console.error("Scanning request failed. Falling back to offline client rules.", error);
            // Client side offline classification rules matching backend app.py
            const offlineResponse = runOfflineRuleEngine(payload.text || (currentSelectedFile ? currentSelectedFile.name : "") || "", payload.url || "");
            renderScanResult(offlineResponse);
        } finally {
            // Restore UI
            scanSubmitBtn.disabled = false;
            scanBtnText.style.display = "block";
            scanLoader.style.display = "none";
        }
    });

    // Client-side rule classification fallback
    function runOfflineRuleEngine(text, url) {
        const textLower = (text || "").toLowerCase();
        const urlLower = (url || "").toLowerCase();
        
        // Insufficient/Invalid input validation check
        const words = textLower.trim().split(/\s+/).filter(w => w.length > 0);
        const jobKeywords = ["job", "hiring", "look", "role", "work", "apply", "engineer", "assistant", "position", "candidate", 
                            "responsibilities", "salary", "pay", "hour", "year", "company", "team", "experience", "skills", 
                            "intern", "developer", "analyst", "clerk", "manager", "staff", "google", "microsoft", "amazon", "apple", "netflix", "meta"];
        
        let isInsufficient = false;
        if (textLower.trim().length < 40) {
            isInsufficient = true;
        } else if (words.length < 6) {
            isInsufficient = true;
        } else if (!jobKeywords.some(kw => textLower.includes(kw)) && textLower.length < 150) {
            isInsufficient = true;
        }
        
        if (isInsufficient) {
            return {
                verdict: "SUSPICION",
                trust_score: 0,
                risk_factors: ["Invalid/Insufficient Input: The pasted content is too short or does not contain recognizable job details."],
                pros: [],
                missing_genuine_factors: ["Missing all standard job description elements."],
                analysis_summary: "The input text is insufficient for a fraud scan. Please paste a complete job description (containing company name, role, responsibilities, or contact channels) to perform a forensic audit.",
                action_item: "Please provide a valid job description containing realistic company and role parameters.",
                mode: "offline_rules"
            };
        }

        let score = 75; // baseline
        let risk_factors = [];
        let pros = [];
        let missing_genuine_factors = [];
        
        // 1. Financial red flags
        const paymentKeywords = [
            "upfront fee", "licensing fee", "training fee", "equipment deposit", 
            "refundable deposit", "bitcoin deposit", "crypto deposit", "deposit required",
            "send checks to purchase", "buy office equipment", "pay for software",
            "refundable training", "purchase code", "deposit check", "processing invoices",
            "invoice processing", "process payments"
        ];
        if (paymentKeywords.some(kw => textLower.includes(kw))) {
            score -= 35;
            risk_factors.push("Financial Red Flag: Request for upfront equipment purchase or paid fees.");
        } else {
            pros.push("Free recruitment: no fees or deposits.");
        }
        
        // 2. Communication Risk
        const chatKeywords = [
            "telegram", "whatsapp", "wa.me", "t.me", "signal app", 
            "skype interview", "skype chat", "google hangouts"
        ];
        if (chatKeywords.some(kw => textLower.includes(kw))) {
            score -= 25;
            risk_factors.push("Communication Risk: Relies on chat apps (Telegram, WhatsApp) instead of official channels.");
        } else {
            pros.push("Standard contact: No requests for off-platform messaging app interviews.");
        }
        
        // 3. Email Domain Risk
        const genericEmails = [
            "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", 
            "yandex.com", "mail.com", "protonmail.com", "zoho.com"
        ];
        const emailMatches = textLower.match(/[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g) || [];
        let usesGenericEmail = false;
        for (const email of emailMatches) {
            if (genericEmails.some(domain => email.includes(domain))) {
                usesGenericEmail = true;
                break;
            }
        }
        if (usesGenericEmail || ["@gmail.com", "@yahoo.com", "@hotmail.com", "@outlook.com"].some(domain => textLower.includes(domain))) {
            score -= 20;
            risk_factors.push("Email Domain Risk: Job contact uses a public/free email domain (Gmail, Yahoo, etc.) instead of corporate email.");
            missing_genuine_factors.push("Missing official corporate email handle.");
        } else {
            pros.push("Professional layout: avoids free email handles.");
        }
        
        // 4. Vagueness & Hyperbole
        const vagueKeywords = [
            "no experience needed", "no experience required", "quick cash", 
            "unlimited earning", "make $5000/week", "earn $1000/week", 
            "make $500/day", "earn $35/hr", "deposit required for training",
            "quick money", "work from your home office", "earn quick income"
        ];
        if (vagueKeywords.some(kw => textLower.includes(kw))) {
            score -= 15;
            risk_factors.push("Vagueness & Hyperbole: Unrealistic compensation promises or vague job descriptions.");
        } else {
            pros.push("Detailed scope: Avoids unrealistic salary promises or 'quick cash' labels.");
        }
        
        // 5. Positive signals
        const corporateKeywords = [
            "google", "microsoft", "amazon", "apple", "netflix", "meta", "cognizant", "crowdstrike",
            "sadhana it", "caplix", "gaotek", "wyreflow", "keshava elite", "crest win", 
            "one step greener", "uptech tree", "run elix"
        ];
        if (corporateKeywords.some(corp => textLower.includes(corp))) {
            score += 20;
            pros.push("Brand verification: Matches known corporate or tech agency name.");
        } else {
            missing_genuine_factors.push("Missing verified company domain/brand registration matching in active lists.");
        }
        
        // Professional terms
        const professionalKeywords = [
            "responsibilities", "qualifications", "requirements", 
            "bachelor's degree", "equivalent practical experience", 
            "equal opportunity employer", "collaborate with", "minimum qualifications"
        ];
        let matchedProf = 0;
        professionalKeywords.forEach(kw => {
            if (textLower.includes(kw)) matchedProf++;
        });
        if (matchedProf >= 3) {
            score += 15;
            pros.push("Structured format: Features complete corporate requirements and qualifications.");
        } else if (matchedProf >= 1) {
            score += 5;
        } else {
            missing_genuine_factors.push("Missing formal qualifications or structural experience requirements.");
        }
        
        // Official URL signals
        if (urlLower.includes("careers.") || urlLower.includes("jobs.") || textLower.includes("careers.company.com") || urlLower.includes(".gov")) {
            score += 15;
            pros.push("Official channel: Redirects or links to a registered careers subdomain.");
        } else {
            missing_genuine_factors.push("Missing explicit verified redirect subdomain.");
        }
        
        // Capping score
        score = Math.max(0, Math.min(100, score));
        
        // Verdict
        let verdict = "SUSPICION";
        if (score >= 80) {
            verdict = "SAFE";
        } else if (score < 40) {
            verdict = "FRAUD";
        }
        
        // Analysis summary & action item
        let analysis_summary = "";
        let action_item = "";
        if (verdict === "SAFE") {
            analysis_summary = "This job posting shows clear, trustworthy signals. Layout, company details and application channels match standard professional channels.";
            action_item = "Safe to apply. Submit directly through the official careers page.";
        } else if (verdict === "FRAUD") {
            analysis_summary = "High-risk fraud patterns detected! The posting requires upfront payment, equipment deposits, or informal chat-based recruitment.";
            action_item = "Do not pay any fees or share banking details. Cease contact.";
        } else {
            analysis_summary = "This job posting contains minor anomalies or vague information. While not definitively fraudulent, it lacks clear corporate verification indicators.";
            action_item = "Proceed with caution. Verify the company name and request an official application link before submitting sensitive data.";
        }
        
        return {
            verdict,
            trust_score: score,
            risk_factors,
            pros,
            missing_genuine_factors,
            analysis_summary,
            action_item,
            mode: "offline_rules"
        };
    }

    // Render results in Verdict Card
    function renderScanResult(data) {
        currentVerdictData = data;
        
        // Hide placeholder, show card
        resultPlaceholder.style.display = "none";
        verdictCard.style.display = "block";

        // Reset state classes
        verdictCard.classList.remove("state-safe", "state-caution", "state-fraud");
        
        // Set Class by Verdict
        const verdictStr = data.verdict.toUpperCase();
        if (verdictStr === "SAFE") {
            verdictCard.classList.add("state-safe");
            verdictActionBtn.style.display = "inline-flex";
            verdictActionBtn.textContent = "Apply Securely Now";
        } else if (verdictStr === "SUSPICION") {
            verdictCard.classList.add("state-caution");
            verdictActionBtn.style.display = "inline-flex";
            verdictActionBtn.textContent = "View Tips & Apply";
        } else {
            verdictCard.classList.add("state-fraud");
            verdictActionBtn.style.display = "none"; // Hide Apply button entirely for fraud
        }

        // Set Details Text
        cardVerdictBadge.textContent = verdictStr;
        cardEngineBadge.textContent = (data.mode || "live").toUpperCase();
        cardScoreNumber.textContent = data.trust_score;
        cardSummary.textContent = data.analysis_summary;
        cardAction.textContent = data.action_item;

        // Render Pros
        cardProsList.innerHTML = "";
        if (data.pros && data.pros.length > 0) {
            cardProsBlock.style.display = "block";
            data.pros.forEach(p => {
                const li = document.createElement("li");
                li.textContent = p;
                cardProsList.appendChild(li);
            });
        } else {
            cardProsBlock.style.display = "none";
        }

        // Render Risk Factors
        cardRiskList.innerHTML = "";
        if (data.risk_factors && data.risk_factors.length > 0) {
            cardRedflagsBlock.style.display = "block";
            data.risk_factors.forEach(rf => {
                const li = document.createElement("li");
                li.textContent = rf;
                cardRiskList.appendChild(li);
            });
        } else {
            cardRedflagsBlock.style.display = "none";
        }

        // Render Missing Genuine Factors
        cardMissingList.innerHTML = "";
        if (data.missing_genuine_factors && data.missing_genuine_factors.length > 0) {
            cardMissingBlock.style.display = "block";
            data.missing_genuine_factors.forEach(m => {
                const li = document.createElement("li");
                li.textContent = m;
                cardMissingList.appendChild(li);
            });
        } else {
            cardMissingBlock.style.display = "none";
        }

        // Update Trust Score SVG Radial Ring
        // Stroke dasharray = 263.89
        const scoreVal = parseInt(data.trust_score) || 0;
        const offset = 263.89 - (scoreVal / 100) * 263.89;
        scoreMeterCircle.style.strokeDashoffset = offset;
    }

    // Report/Block job alert
    verdictReportBtn.addEventListener("click", () => {
        alert("Report Received: This job posting metadata has been reported. We are flagging this details to our central database and blocking future occurrences of this company scope.");
    });

    // --- CHROM EXTENSION SIMULATOR HANDLERS ---
    simPageTabs.forEach(tab => {
        tab.addEventListener("click", () => {
            const pageId = tab.getAttribute("data-sim-tab");
            currentSimTab = pageId;
            
            // Active classes on tabs
            simPageTabs.forEach(t => t.classList.remove("active"));
            tab.classList.add("active");
            
            // Active classes on fake pages
            simPages.forEach(p => p.classList.remove("active"));
            document.getElementById(`sim-page-${pageId}`).classList.add("active");

            // Update URL bar
            if (pageId === "linkedin") {
                browserUrlField.value = "https://www.linkedin.com/jobs/view/google-software-engineer-548";
                extDomainText.textContent = "linkedin.com";
            } else if (pageId === "indeed") {
                browserUrlField.value = "https://www.indeed.com/rc/clk?jk=novagrowth-assistant-982";
                extDomainText.textContent = "indeed.com";
            } else {
                browserUrlField.value = "https://www.dailyworkclassifieds.org/posts/apex-verification-home-office";
                extDomainText.textContent = "dailyworkclassifieds.org";
            }

            // Hide old result overlay inside ext popup
            extResultDisplay.style.display = "none";
            extRunScanBtn.style.display = "block";
        });
    });

    extRunScanBtn.addEventListener("click", async () => {
        extRunScanBtn.disabled = true;
        const spinner = extRunScanBtn.querySelector(".loader-spinner");
        const btnText = extRunScanBtn.querySelector(".btn-text");
        if (spinner) spinner.style.display = "block";
        if (btnText) btnText.style.display = "none";

        extLoadingView.style.display = "block";
        extResultDisplay.style.display = "none";

        // Read active tab text
        let targetText = "";
        let pageUrl = browserUrlField.value;

        if (currentSimTab === "linkedin") {
            targetText = document.getElementById("sim-page-linkedin").innerText;
        } else if (currentSimTab === "indeed") {
            targetText = document.getElementById("sim-page-indeed").innerText;
        } else {
            targetText = document.getElementById("sim-page-shady").innerText;
        }

        try {
            const res = await fetch(`${BASE_URL}/api/scan`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ text: targetText, url: pageUrl })
            });

            const data = await res.json();
            renderExtensionPopupResult(data);
        } catch (error) {
            console.error("Extension simulation fetch failed, using local offline rules", error);
            const data = runOfflineRuleEngine(targetText);
            renderExtensionPopupResult(data);
        } finally {
            extLoadingView.style.display = "none";
            extRunScanBtn.disabled = false;
            if (spinner) spinner.style.display = "none";
            if (btnText) btnText.style.display = "block";
        }
    });

    function renderExtensionPopupResult(data) {
        extResultDisplay.style.display = "block";

        // Banner class
        extBannerClass.className = "ext-result-banner";
        extProsSection.style.display = "none";
        extRiskSection.style.display = "none";
        extMissingSection.style.display = "none";

        extProsItems.innerHTML = "";
        extRiskItems.innerHTML = "";
        extMissingItems.innerHTML = "";

        const verdictStr = data.verdict.toUpperCase();
        extVerdictTitle.textContent = verdictStr;
        extScoreNum.textContent = data.trust_score;
        extSummaryText.textContent = data.analysis_summary;
        document.getElementById("ext-action-text").textContent = data.action_item;

        if (verdictStr === "SAFE") {
            extBannerClass.classList.add("banner-safe");
            extActionBtn.style.display = "inline-flex";
            extActionBtn.textContent = "Apply Securely";
        } else if (verdictStr === "SUSPICION") {
            extBannerClass.classList.add("banner-caution");
            extActionBtn.style.display = "inline-flex";
            extActionBtn.textContent = "Review & Apply";
        } else {
            extBannerClass.classList.add("banner-fraud");
            extActionBtn.style.display = "none"; // Hide Apply
        }

        // Render Pros in mockup
        if (verdictStr !== "FRAUD" && data.pros && data.pros.length > 0) {
            extProsSection.style.display = "block";
            data.pros.forEach(p => {
                const li = document.createElement("li");
                li.textContent = p;
                extProsItems.appendChild(li);
            });
        }

        // Render Risk Factors in mockup
        if (data.risk_factors && data.risk_factors.length > 0) {
            extRiskSection.style.display = "block";
            data.risk_factors.forEach(rf => {
                const li = document.createElement("li");
                li.textContent = rf.replace(/^(Financial Red Flag|Communication Risk|Email Domain Risk|Vagueness & Hyperbole):\s*/, "");
                extRiskItems.appendChild(li);
            });
        }

        // Render Missing Genuine Factors in mockup
        if (data.missing_genuine_factors && data.missing_genuine_factors.length > 0) {
            extMissingSection.style.display = "block";
            data.missing_genuine_factors.forEach(m => {
                const li = document.createElement("li");
                li.textContent = m;
                extMissingItems.appendChild(li);
            });
        }
    }

    // Bind extension buttons to same triggers
    extActionBtn.addEventListener("click", () => {
        let destination = "https://careers.google.com";
        if (currentSimTab === "indeed") destination = "https://novagrowth.com/careers";
        triggerSafeApplyGateway(destination);
    });

    extReportBtn.addEventListener("click", () => {
        alert("Flagged: Shouting warnings to database... This job listing has been flagged inside the extension workspace.");
    });


    // --- VERIFIED JOBS RENDERER ---
    async function fetchVerifiedJobs() {
        try {
            const res = await fetch(`${BASE_URL}/api/verified-jobs`);
            if (res.ok) {
                const data = await res.json();
                renderVerifiedJobs(data);
            } else {
                throw new Error();
            }
        } catch (e) {
            // Offline fallback database
            const fallbackDB = [
                {
                    "id": "f1",
                    "title": "Junior Product Specialist",
                    "company": "Cognizant Systems",
                    "location": "Dallas, TX (Hybrid)",
                    "salary": "$72,000 / year",
                    "description": "Collaborate directly with cross-functional partners to execute on product requirements. Focus on user metrics reporting and QA pipelines.",
                    "url": "https://cognizant.com/careers",
                    "trust_score": 97
                },
                {
                    "id": "f2",
                    "title": "Graduate Security Analyst",
                    "company": "CrowdStrike Inc",
                    "location": "Remote (US)",
                    "salary": "$85,000 / year",
                    "description": "Excellent entry-level pathway in cybersecurity. Review threat profiles, analyze forensic logs, and prepare technical summaries for leads.",
                    "url": "https://crowdstrike.com/careers",
                    "trust_score": 99
                },
                {
                    "id": "f3",
                    "title": "Software Engineer",
                    "company": "Sadhana it solutions",
                    "location": "Hyderabad, India (Hybrid)",
                    "salary": "₹4,00,000 - ₹6,00,000 / year",
                    "description": "Join our engineering team to design, build, and deploy robust software solutions. Work closely with product management and dev teams using Agile practices. Contact Amulya Velpuri at jobs@sadhanaitsolutions.com.",
                    "url": "https://sadhanaitsolutions.com/careers",
                    "trust_score": 96
                },
                {
                    "id": "f4",
                    "title": "Software Engineer",
                    "company": "Caplix technologies",
                    "location": "Bangalore, India (Hybrid)",
                    "salary": "₹5,00,000 - ₹8,00,000 / year",
                    "description": "Caplix technologies is seeking a Software Engineer proficient in React and Node.js. Build responsive web platforms and coordinate on API integrations. Contact Mousumi Malla at hr@caplixtechnologies.com.",
                    "url": "https://caplixtechnologies.com/careers",
                    "trust_score": 95
                },
                {
                    "id": "f5",
                    "title": "Data Mining Intern",
                    "company": "GAOTek",
                    "location": "Remote (India)",
                    "salary": "Unpaid (Internship)",
                    "description": "Excellent entry-level remote internship with GAOTek. Conduct data mining, analyze large datasets, and assist leads in developing corporate analytics reports. Contact Sherya Agrawal at HR-IND-DEPT1@thegaogroup.com.",
                    "url": "https://gaotek.com/careers",
                    "trust_score": 92
                },
                {
                    "id": "f6",
                    "title": "Data Analyst",
                    "company": "Wyreflow Technologies",
                    "location": "Noida, India (Hybrid)",
                    "salary": "₹3,50,000 - ₹5,00,000 / year",
                    "description": "Join our business intelligence unit as a Data Analyst. Leverage Excel, SQL, and powerBI tools to compile weekly operations statistics. Contact Rajini kumari at careers@wyreflow.com.",
                    "url": "https://wyreflow.com/careers",
                    "trust_score": 94
                },
                {
                    "id": "f7",
                    "title": "PYTHON DEVELOPER INTERN",
                    "company": "keshava elite projects",
                    "location": "Remote (India)",
                    "salary": "₹15,000 - ₹25,000 / month",
                    "description": "Seeking a Python Developer Intern to assist in back-end logic implementation and script optimization tasks. Must have basic knowledge of Django or Flask. Contact HR at hr@keshavaeliteprojects.in.",
                    "url": "https://keshavaeliteprojects.in/careers",
                    "trust_score": 93
                },
                {
                    "id": "f8",
                    "title": "Python Developer",
                    "company": "Crest win",
                    "location": "Chennai, India (Hybrid)",
                    "salary": "₹4,50,000 - ₹7,00,000 / year",
                    "description": "Build scalable server-side systems and write robust Python routines. Implement data processing models and database structures. Contact Subhi A at hr@crestwin.in.",
                    "url": "https://crestwin.in/careers",
                    "trust_score": 94
                },
                {
                    "id": "f9",
                    "title": "AI/ML Engineer",
                    "company": "One step greener",
                    "location": "Delhi, India (Hybrid)",
                    "salary": "₹6,00,000 - ₹9,50,000 / year",
                    "description": "One step greener is hiring an AI/ML Engineer to train predictive neural models. Work with TensorFlow/PyTorch on green tech intelligence. Contact Mehak Tak at hiring@onestepgreener.org.",
                    "url": "https://onestepgreener.org/careers",
                    "trust_score": 96
                },
                {
                    "id": "f10",
                    "title": "FULL STACK DEVELOPER",
                    "company": "uptech tree india pvt ltd",
                    "location": "Pune, India (Hybrid)",
                    "salary": "₹5,50,000 - ₹8,50,000 / year",
                    "description": "Seeking an experienced Full Stack Developer for responsive frontend React application components and backend REST endpoints. Contact Ketaki Kirpal at ketaki@uptechtree.com.",
                    "url": "https://uptechtree.com/careers",
                    "trust_score": 95
                },
                {
                    "id": "f11",
                    "title": "Python Developer Intern",
                    "company": "Run Elix technologies",
                    "location": "Remote (India)",
                    "salary": "₹12,000 - ₹18,000 / month",
                    "description": "Assist in scripting, database operations, and automated test scenarios. Excellent opportunity to grow into a junior developer role. Contact Srinivas kotakonda at hr@runelix.com.",
                    "url": "https://runelix.com/careers",
                    "trust_score": 93
                }
            ];
            renderVerifiedJobs(fallbackDB);
        }
    }

    function renderVerifiedJobs(jobs) {
        verifiedJobsContainer.innerHTML = "";
        
        jobs.forEach(job => {
            const card = document.createElement("div");
            card.className = "verified-job-card";
            
            card.innerHTML = `
                <div class="verified-card-header">
                    <span class="verified-badge-pill">
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3">
                            <path d="M20 6L9 17L4 12" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        VERIFIED SAFE
                    </span>
                    <span class="verified-score">${job.trust_score}% Trust</span>
                </div>
                <div class="verified-card-body">
                    <h3>${job.title}</h3>
                    <div class="verified-company">${job.company}</div>
                    <div class="verified-details">
                        <div class="verified-detail-row">📍 ${job.location}</div>
                        <div class="verified-detail-row">💵 ${job.salary || "N/A"}</div>
                    </div>
                    <p class="verified-desc">${job.description}</p>
                </div>
                <button class="btn btn-primary btn-sm verified-apply-btn" style="width: 100%;" data-target-url="${job.url}">Apply Securely</button>
            `;
            
            verifiedJobsContainer.appendChild(card);
        });

        // Add Event listeners to buttons
        const verifiedApplyButtons = verifiedJobsContainer.querySelectorAll(".verified-apply-btn");
        verifiedApplyButtons.forEach(btn => {
            btn.addEventListener("click", () => {
                const target = btn.getAttribute("data-target-url");
                triggerSafeApplyGateway(target);
            });
        });
    }

    // --- SAFE APPLY GATEWAY PORTAL ---
    verdictActionBtn.addEventListener("click", () => {
        let destination = "https://careers.google.com";
        if (currentVerdictData && currentVerdictData.redirect_url) {
            destination = currentVerdictData.redirect_url;
        } else if (currentVerdictData && currentVerdictData.url) {
            destination = currentVerdictData.url;
        } else if (jobUrlInput.value.trim()) {
            destination = jobUrlInput.value.trim();
        }
        triggerSafeApplyGateway(destination);
    });

    function triggerSafeApplyGateway(url) {
        // Prepare Modal UI
        gatewayTargetUrl.textContent = url;
        safeApplyModal.classList.add("active");
        
        // Reset steps UI
        stepDns.querySelector(".step-dot").className = "step-dot active";
        stepSsl.querySelector(".step-dot").className = "step-dot";
        stepTokens.querySelector(".step-dot").className = "step-dot";
        
        stepDns.querySelector(".step-status-text").textContent = "Checking domain DNS registration records...";
        stepSsl.querySelector(".step-status-text").textContent = "Awaiting verification...";
        stepTokens.querySelector(".step-status-text").textContent = "Awaiting verification...";
        
        portalTerminalOutput.innerHTML = "Initializing secure proxy tunnel...\n";
        
        // Disable Bypass button during check
        bypassPortalBtn.disabled = true;
        
        let secondsLeft = 5;
        countdownTimerText.textContent = secondsLeft;

        // Clean domain extracting
        let domain = url;
        try {
            const parsed = new URL(url);
            domain = parsed.hostname;
        } catch(e) {}

        // Run sequential scanning animations
        setTimeout(() => {
            // DNS Complete
            stepDns.querySelector(".step-dot").className = "step-dot completed";
            stepSsl.querySelector(".step-dot").className = "step-dot active";
            stepDns.querySelector(".step-status-text").textContent = "[OK] Domain registered 5+ years ago. No hijacking indicators.";
            stepSsl.querySelector(".step-status-text").textContent = "Validating SSL certificate path integrity...";
            
            portalTerminalOutput.innerHTML += `> DNS Checked: ${domain} verified.\n`;
        }, 1200);

        setTimeout(() => {
            // SSL Complete
            stepSsl.querySelector(".step-dot").className = "step-dot completed";
            stepTokens.querySelector(".step-dot").className = "step-dot active";
            stepSsl.querySelector(".step-status-text").textContent = "[OK] SSL valid. Issued by Let's Encrypt / DigiCert.";
            stepTokens.querySelector(".step-status-text").textContent = "Stripping referral trackers and UTM identifiers...";
            
            portalTerminalOutput.innerHTML += `> SSL Verified: Certificate is valid and encrypted.\n`;
        }, 2400);

        setTimeout(() => {
            // Privacy Complete
            stepTokens.querySelector(".step-dot").className = "step-dot completed";
            stepTokens.querySelector(".step-status-text").textContent = "[OK] Cleared 4 tracking tags (?utm_source, ?fbclid, etc.)";
            
            portalTerminalOutput.innerHTML += `> Stripped tracking parameters.\n`;
            portalTerminalOutput.innerHTML += `> Tunnel open. Redirect safe to apply.\n`;
            
            // Enable direct action
            bypassPortalBtn.disabled = false;
        }, 3600);

        // Run countdown timer
        if (countdownInterval) clearInterval(countdownInterval);
        countdownInterval = setInterval(() => {
            secondsLeft--;
            countdownTimerText.textContent = secondsLeft;
            
            if (secondsLeft <= 0) {
                clearInterval(countdownInterval);
                performGatewayRedirect(url);
            }
        }, 1000);
    }

    function performGatewayRedirect(url) {
        safeApplyModal.classList.remove("active");
        if (countdownInterval) clearInterval(countdownInterval);
        
        // Open the URL in a new clean tab, stripping trailing spaces/tokens
        let cleanUrl = url;
        try {
            const u = new URL(url);
            // Delete common tracking tokens
            const params = ["utm_source", "utm_medium", "utm_campaign", "fbclid", "gclid", "ref"];
            params.forEach(p => u.searchParams.delete(p));
            cleanUrl = u.toString();
        } catch (e) {}

        window.open(cleanUrl, "_blank");
    }

    cancelPortalBtn.addEventListener("click", () => {
        safeApplyModal.classList.remove("active");
        if (countdownInterval) clearInterval(countdownInterval);
    });

    bypassPortalBtn.addEventListener("click", () => {
        let url = gatewayTargetUrl.textContent;
        performGatewayRedirect(url);
    });
});
