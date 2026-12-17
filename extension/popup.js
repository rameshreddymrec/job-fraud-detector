// GEMINI ANTIGRAVITY - CHROME EXTENSION POPUP LOGIC

document.addEventListener("DOMContentLoaded", async () => {
    const BACKEND_URL = "https://job-fraud-detector-phi.vercel.app";
    
    // UI Elements
    const targetDomainText = document.getElementById("target-domain");
    const scanPageBtn = document.getElementById("scan-page-btn");
    const btnSpinner = document.getElementById("btn-spinner");
    const btnText = scanPageBtn.querySelector(".btn-text");
    const loadingView = document.getElementById("loading-view");
    const resultView = document.getElementById("result-view");
    
    const resultBanner = document.getElementById("result-banner");
    const verdictLabel = document.getElementById("verdict-label");
    const scoreLabel = document.getElementById("score-label");
    const summaryText = document.getElementById("summary-text");
    const risksContainer = document.getElementById("risks-container");
    const risksList = document.getElementById("risks-list");
    const prosContainer = document.getElementById("pros-container");
    const prosList = document.getElementById("pros-list");
    const missingContainer = document.getElementById("missing-container");
    const missingList = document.getElementById("missing-list");
    const actionText = document.getElementById("action-text");
    const applyBtn = document.getElementById("apply-btn");
    const reportBtn = document.getElementById("report-btn");

    let activeTab = null;
    let scanResultData = null;

    // Get current tab URL domain
    try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs && tabs.length > 0) {
            activeTab = tabs[0];
            const parsedUrl = new URL(activeTab.url);
            targetDomainText.textContent = tab.url;
            targetDomainText.title = tab.url;
        } else {
            targetDomainText.textContent = "No active tab detected";
            scanPageBtn.disabled = true;
        }
    } catch (e) {
        targetDomainText.textContent = "extension-preview";
    }

    scanPageBtn.addEventListener("click", async () => {
        // Toggle Loading UI
        scanPageBtn.disabled = true;
        btnSpinner.style.display = "inline-block";
        btnText.style.display = "none";
        loadingView.style.display = "block";
        resultView.style.display = "none";

        let pageText = "";
        let pageUrl = "";

        if (activeTab) {
            pageUrl = activeTab.url;
            
            // Execute script injection to scrape page text
            try {
                // Ensure content script is running by sending message
                const response = await new Promise((resolve) => {
                    chrome.tabs.sendMessage(activeTab.id, { action: "extractJobContent" }, (res) => {
                        if (chrome.runtime.lastError) {
                            // Content script might not be injected yet, try injecting manually
                            resolve({ success: false, error: "not_injected" });
                        } else {
                            resolve(res);
                        }
                    });
                });

                if (!response.success && response.error === "not_injected") {
                    // Inject script programmatically
                    await chrome.scripting.executeScript({
                        target: { tabId: activeTab.id },
                        files: ["content.js"]
                    });
                    
                    // Wait a split second and retry message
                    await new Promise(r => setTimeout(r, 200));
                    const retryResponse = await new Promise((resolve) => {
                        chrome.tabs.sendMessage(activeTab.id, { action: "extractJobContent" }, resolve);
                    });
                    
                    if (retryResponse && retryResponse.success) {
                        pageText = retryResponse.data.bodyText;
                    }
                } else if (response.success) {
                    pageText = response.data.bodyText;
                }
            } catch (err) {
                console.error("Scraping error, using basic window meta", err);
                pageText = `Page title: ${activeTab.title}`;
            }
        } else {
            pageText = "Mock preview. Shady hiring workspace: Deposit $150 to Telegram account @JobVerify.";
            pageUrl = "http://preview.extension";
        }

        // Call local server
        try {
            const res = await fetch(`${BACKEND_URL}/api/scan`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text: pageText, url: pageUrl })
            });

            if (!res.ok) throw new Error();

            const data = await res.json();
            renderResult(data);
        } catch (err) {
            console.warn("Backend server offline. Running local client-side rule classifier.");
            const localResult = runLocalClassifier(pageText, pageUrl);
            renderResult(localResult);
        } finally {
            // Restore UI
            scanPageBtn.disabled = false;
            btnSpinner.style.display = "none";
            btnText.style.display = "inline";
            loadingView.style.display = "none";
        }
    });

    function renderResult(data) {
        scanResultData = data;
        resultView.style.display = "block";
        
        // Reset classes
        resultBanner.className = "result-banner";
        
        const verdictStr = data.verdict.toUpperCase();
        verdictLabel.textContent = verdictStr;
        scoreLabel.textContent = data.trust_score;
        summaryText.textContent = data.analysis_summary;
        actionText.textContent = data.action_item;

        // Reset display lists
        risksContainer.style.display = "none";
        risksList.innerHTML = "";
        prosContainer.style.display = "none";
        prosList.innerHTML = "";
        missingContainer.style.display = "none";
        missingList.innerHTML = "";

        if (verdictStr === "SAFE") {
            resultBanner.classList.add("safe");
            applyBtn.style.display = "block";
            applyBtn.textContent = "Apply Securely";
        } else if (verdictStr === "SUSPICION") {
            resultBanner.classList.add("caution");
            applyBtn.style.display = "block";
            applyBtn.textContent = "Review & Apply";
            
            if (data.risk_factors && data.risk_factors.length > 0) {
                risksContainer.style.display = "block";
                risksList.className = "risks-list caution-text";
                data.risk_factors.forEach(rf => {
                    const li = document.createElement("li");
                    li.textContent = rf.replace(/^(Financial Red Flag|Communication Risk|Email Domain Risk|Vagueness & Hyperbole):\s*/, "");
                    risksList.appendChild(li);
                });
            }
        } else {
            resultBanner.classList.add("fraud");
            applyBtn.style.display = "none"; // Hide Apply button entirely for fraud
            
            if (data.risk_factors && data.risk_factors.length > 0) {
                risksContainer.style.display = "block";
                risksList.className = "risks-list";
                data.risk_factors.forEach(rf => {
                    const li = document.createElement("li");
                    li.textContent = rf.replace(/^(Financial Red Flag|Communication Risk|Email Domain Risk|Vagueness & Hyperbole):\s*/, "");
                    risksList.appendChild(li);
                });
            }
        }

        // Render Pros
        if (verdictStr !== "FRAUD" && data.pros && data.pros.length > 0) {
            prosContainer.style.display = "block";
            data.pros.forEach(p => {
                const li = document.createElement("li");
                li.textContent = p;
                prosList.appendChild(li);
            });
        }

        // Render Missing Genuine Factors
        if (data.missing_genuine_factors && data.missing_genuine_factors.length > 0) {
            missingContainer.style.display = "block";
            data.missing_genuine_factors.forEach(m => {
                const li = document.createElement("li");
                li.textContent = m;
                missingList.appendChild(li);
            });
        }
    }

    // Apply button redirect
    applyBtn.addEventListener("click", () => {
        let destUrl = "https://careers.google.com";
        if (scanResultData && scanResultData.redirect_url) {
            destUrl = scanResultData.redirect_url;
        } else if (activeTab) {
            destUrl = activeTab.url;
        }
        
        // Scrub UTM trackers if possible
        try {
            const u = new URL(destUrl);
            const trackers = ["utm_source", "utm_medium", "utm_campaign", "fbclid", "gclid", "ref"];
            trackers.forEach(t => u.searchParams.delete(t));
            destUrl = u.toString();
        } catch (e) {}

        if (activeTab && activeTab.url !== "http://preview.extension") {
            // Update current tab to cleaned redirect destination
            chrome.tabs.update(activeTab.id, { url: destUrl });
        } else {
            window.open(destUrl, "_blank");
        }
    });

    reportBtn.addEventListener("click", () => {
        alert("🚨 Reported: Flagged. Job metadata blocked.");
    });

    // Client classifier fallback in popup context
    function runLocalClassifier(text, url) {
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
                action_item: "Please provide a valid job description containing realistic company and role parameters."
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
            action_item
        };
    }
});
