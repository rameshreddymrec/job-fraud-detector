// GEMINI ANTIGRAVITY - CHROME EXTENSION CONTENT SCRIPT

// This script extracts the primary textual content of the active job page.
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "extractJobContent") {
        try {
            // Remove non-content blocks to avoid pollution and save token bandwidth
            const clone = document.documentElement.cloneNode(true);
            const tagsToRemove = ["script", "style", "nav", "footer", "header", "iframe", "noscript"];
            tagsToRemove.forEach(tag => {
                const elements = clone.querySelectorAll(tag);
                elements.forEach(el => el.remove());
            });

            // Targeted extraction for main job details on popular boards
            let text = "";
            const currentUrl = window.location.href.toLowerCase();
            
            if (currentUrl.includes("linkedin.com/jobs") || currentUrl.includes("linkedin.com/search")) {
                const jobContainer = document.querySelector(".jobs-description") || 
                                     document.querySelector(".jobs-search__job-details") || 
                                     document.querySelector(".jobs-box-container") ||
                                     document.querySelector(".job-view-layout");
                if (jobContainer) {
                    text = jobContainer.innerText || jobContainer.textContent || "";
                }
            } else if (currentUrl.includes("indeed.com")) {
                const jobContainer = document.querySelector("#jobDescriptionText") || 
                                     document.querySelector(".jobsearch-JobComponent-description") || 
                                     document.querySelector(".jobsearch-ViewJobLayout-jobDisplay");
                if (jobContainer) {
                    text = jobContainer.innerText || jobContainer.textContent || "";
                }
            }
            
            // Fallback: If not on standard jobs page or targeted element is missing, scrape clean page body
            if (!text) {
                const clone = document.documentElement.cloneNode(true);
                const tagsToRemove = ["script", "style", "nav", "footer", "header", "iframe", "noscript"];
                tagsToRemove.forEach(tag => {
                    const elements = clone.querySelectorAll(tag);
                    elements.forEach(el => el.remove());
                });
                text = clone.innerText || clone.textContent || "";
            }
            
            // Clean up double spacing and compress whitespace
            text = text.replace(/\s+/g, " ").trim();
            
            // Slice content to 4000 characters maximum to avoid oversized requests
            const pageData = {
                title: document.title,
                url: window.location.href,
                bodyText: text.substring(0, 4000)
            };
            
            sendResponse({ success: true, data: pageData });
        } catch (e) {
            sendResponse({ success: false, error: e.message });
        }
    }
    return true; // Keep channel open for async response
});
