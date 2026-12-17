<div align="center">

# 🕵️ AI-Based Detection of Fraudulent Job Postings

**AI-powered platform that flags fake job postings using Gemini AI, giving job seekers a Trust Score before they apply**

<a href="https://job-fraud-detector-phi.vercel.app/"><img src="https://img.shields.io/badge/Live%20Demo-000000?style=for-the-badge&logo=vercel&logoColor=white"></a>
<a href="https://github.com/rameshreddymrec/job-fraud-detector"><img src="https://img.shields.io/badge/View%20Repo-181717?style=for-the-badge&logo=github&logoColor=white"></a>
<img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white">
<img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white">
<img src="https://img.shields.io/badge/Gemini%20AI-8E75FF?style=for-the-badge&logo=googlegemini&logoColor=white">
<img src="https://img.shields.io/badge/Chrome%20Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white">

</div>

<br>

## 📖 About

Fake job postings are a growing problem — scams asking for upfront "training fees," fake HR contacts on Telegram, and cloned company listings trick job seekers every day. **Recruitment Fraud Detector** analyzes job postings and returns a **Trust Score** powered by Gemini AI, flagging red flags like suspicious payment requests, unofficial contact channels, and mismatched company details — before the user ever applies.

Built on analysis of 500+ real job postings using NLP and TF-IDF-based pattern detection, the system evolved into a full platform with an aggregator, a Chrome extension, and a "Safe Apply" redirect flow that checks a company's domain before sending users through.

<br>

## ✨ Features

- 🧠 **AI Job Scanner** — paste raw job text, a job posting URL, or upload a screenshot/PDF of an offer for instant analysis
- 🎯 **Trust Score** — Gemini AI returns a 0–100 score with a forensic summary and detected red flags
- 🟢🟡🔴 **Mock Scenarios** — test Safe, Caution, and Fraud examples instantly without needing a real posting
- 🧩 **Chrome Extension** — "One-Click Page Scan" overlays a Trust Score directly on job platforms like LinkedIn, Indeed, and other listing sites
- 🔒 **Safe Apply Gateway** — before redirecting to an application link, runs a domain inspection, SSL security audit, and privacy scrub
- 📋 **Aggregated Verified Jobs Directory** — browse postings that have already passed deep structural checks
- 💡 **Action Plan Guidance** — tells users exactly what to do next (e.g. apply only via official domains, never share banking details upfront)

<br>

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Backend / API | Python, FastAPI (serverless) |
| AI Analysis | Google Gemini AI |
| Fraud Modeling | NLP preprocessing, TF-IDF pattern detection |
| Frontend | HTML, CSS, Vanilla JavaScript |
| Browser Extension | Chrome Extension (Manifest-based, loaded via Developer Mode) |
| Deployment | Vercel (serverless) |

<br>

## 📂 Project Structure

```
├── api/            # FastAPI serverless endpoints (Gemini AI integration, scoring logic)
├── backend/        # Core fraud detection & scoring logic
├── extension/      # Chrome extension source (Load Unpacked in Developer Mode)
├── frontend/       # Web interface — scanner, dashboard, Safe Apply flow
├── requirements.txt
└── vercel.json     # Deployment configuration
```

<br>

## ⚙️ How It Works

1. **Input** — user submits a job posting as raw text, a URL, or an uploaded screenshot/PDF
2. **AI Analysis** — Gemini AI scans the content for red flags: unofficial payment requests, non-corporate contact channels, urgency language, mismatched domains
3. **Trust Score** — a 0–100 score is generated along with a forensic summary and specific risk factors
4. **Safe Apply** — if the user proceeds, the platform verifies the destination domain, checks SSL, and scrubs tracking before redirecting
5. **Extension Layer** — the same scanning logic runs directly inside the browser via the Chrome extension for one-click checks on live job platforms

<br>

## 🚀 Getting Started

```bash
# Clone the repository
git clone https://github.com/DevikaKondapalli/Recruitment-Fraud-Detector.git
cd Recruitment-Fraud-Detector

# Install backend dependencies
pip install -r requirements.txt

# Run the API locally
uvicorn api.main:app --reload
```

**Load the Chrome extension:**
1. Go to `chrome://extensions`
2. Enable **Developer Mode**
3. Click **Load Unpacked** and select the `/extension` folder

Or try it live: **[fraud-dectection.vercel.app](https://fraud-dectection.vercel.app)**

<br>

## 🔮 Future Improvements

- Expand training data beyond 500 postings for stronger fraud detection accuracy
- Multi-source aggregation (LinkedIn, Naukri, Indeed) with source attribution
- Founder/admin dashboard to track flagged postings and user activity
- User accounts with saved application history

<br>

## 👩‍💻 Author

**Devika Kondapalli**
[LinkedIn](https://www.linkedin.com/in/devika-kondapalli) · [GitHub](https://github.com/DevikaKondapalli) · kondapallidevika996@gmail.com
