import os
import re
import json
import urllib.parse
import requests
from fastapi import FastAPI, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import Optional, List
import google.generativeai as genai
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Initialize FastAPI
app = FastAPI(title="Recruitment Fraud Detector Engine")

# Enable CORS for frontend and extension development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Gemini API configuration
api_key = os.getenv("GEMINI_API_KEY")
is_simulation_mode = not api_key

if not is_simulation_mode:
    genai.configure(api_key=api_key)
    print("Gemini API configured successfully in LIVE mode.")
else:
    print("No GEMINI_API_KEY found. Running backend in SIMULATION mode.")

# Data Models
class ScanRequest(BaseModel):
    text: Optional[str] = None
    url: Optional[str] = None
    image_data: Optional[str] = None  # Base64 data (optional mock scan)

class ScanResponse(BaseModel):
    verdict: str  # SAFE, SUSPICION, FRAUD
    trust_score: int  # 0 to 100
    risk_factors: List[str]
    pros: List[str]
    missing_genuine_factors: List[str]
    analysis_summary: str
    action_item: str
    mode: str  # live or simulated
    redirect_url: Optional[str] = None  # The parsed official destination URL

# Predefined Simulated Scenarios for fallback and quick testing
MOCK_SCENARIOS = [
    {
        "keywords": ["google", "microsoft", "amazon", "apple", "netflix", "meta", "software engineer", "product manager"],
        "verdict": "SAFE",
        "trust_score": 96,
        "risk_factors": [],
        "pros": [
            "Official corporate domain careers link included.",
            "Standard corporate benefits and transparent salary package.",
            "Detailed technical requirements matched to real industry roles."
        ],
        "missing_genuine_factors": [],
        "analysis_summary": "This job posting matches established corporate patterns from a highly trusted official domain. The hiring structure and details are consistent with standard roles.",
        "action_item": "Safe to apply. Ensure you submit your application through the official corporate career portal."
    },
    {
        "keywords": ["upfront fee", "licensing fee", "training fee", "equipment deposit", "refundable deposit", "bitcoin deposit", "crypto deposit", "send checks to purchase", "buy office equipment", "whatsapp interview", "telegram interview"],
        "verdict": "FRAUD",
        "trust_score": 12,
        "risk_factors": [
            "Financial Red Flag: Request for upfront equipment purchase or mandatory paid training.",
            "Communication Risk: High reliance on off-platform chat channels (e.g. Telegram, WhatsApp) instead of official channels."
        ],
        "pros": [],
        "missing_genuine_factors": [
            "Missing verified corporate website link.",
            "Missing corporate domain email address (uses free hotmail/yahoo domain).",
            "Missing physical office location or legal business details."
        ],
        "analysis_summary": "This posting demands upfront financial commitment or uses non-standard messaging apps. Legitimate employers will never ask you to pay fees or buy equipment with a promise of later reimbursement.",
        "action_item": "DO NOT provide any personal banking information, credit card details, or identity documents. Cease contact immediately."
    },
    {
        "keywords": ["no experience needed", "make $5000/week", "earn $1000/week", "quick cash", "unlimited earning", "cash commission"],
        "verdict": "SUSPICION",
        "trust_score": 55,
        "risk_factors": [
            "Vagueness & Hyperbole: Unrealistic compensation listed for basic skills or entry-level duties.",
            "Communication Risk: Uses a generic email domain (Gmail/Yahoo) instead of an official company handle.",
            "High Urgency: Attempts to rush candidate sign-up with immediate start pressure."
        ],
        "pros": [
            "Describes basic day-to-day administrative tasks."
        ],
        "missing_genuine_factors": [
            "Missing detailed company description and registered office address.",
            "Missing official hiring manager credentials or LinkedIn verification details."
        ],
        "analysis_summary": "The job description is vague and features compensation promises that are disproportionately high. It also uses a public email domain, which is unusual for reputable firms.",
        "action_item": "Verify the company's registration. Reach out to current employees on LinkedIn to confirm if this opening is real before providing resume details."
    }
]

DEFAULT_SIMULATED_RESPONSE = {
    "verdict": "SUSPICION",
    "trust_score": 65,
    "risk_factors": [
        "Vagueness: Details about day-to-day responsibilities and official contact domains are limited."
    ],
    "pros": [
        "No upfront payment or registration fee requested."
    ],
    "missing_genuine_factors": [
        "Missing verified company domain.",
        "Missing detailed selection and interview process description."
    ],
    "analysis_summary": "The job details appear thin. While not overtly fraudulent, the listing is missing crucial corporate structural information.",
    "action_item": "Search the employer name online to cross-reference their official career page before submitting any application."
}

# Master Prompt template
MASTER_PROMPT_TEMPLATE = """You are the core intelligence engine of "Recruitment Fraud Detector," a state-of-the-art Online Recruitment Fraud Detector. Your mission is to protect freshers and job seekers by analyzing job postings for deceptive, fraudulent, or predatory practices.

Analyze the following Job Posting Data (which may include Title, Company, Description, Application Method, and Salary details).

### Input Data:
{job_data}

### Evaluation Criteria:
Evaluate the input against these high-risk fraud vectors:
1. Financial Red Flags: Requests for upfront fees, mandatory paid training, buying your own equipment with promised reimbursement, or cryptocurrency transactions.
2. Vagueness & Hyperbole: Vague job descriptions ("work from home," "no experience needed," "make $5000/week") paired with unrealistically high compensation.
3. Communication & Domain Risk: Use of generic emails (Gmail, Yahoo) instead of corporate domains, poor grammar, or high-pressure tactics.
4. Urgency: Artificial pressure to interview or accept an offer immediately without a formal process.

Identify also:
1. Pros / Positive Signals: Elements indicating legitimacy, such as reference to a real company, detailed and standard requirements, realistic compensation, and official corporate channels.
2. Missing Genuine Factors: Important trust markers typically found in genuine jobs that are missing here (e.g. company domain emails, corporate website links, clear physical addresses, standard selection processes).

### Output Format:
Provide your analysis in a strict, clean JSON format so the frontend application can render it beautifully. Do not include conversational filler. Your response MUST be valid JSON conforming to the schema below.

{{
  "verdict": "SAFE" | "SUSPICION" | "FRAUD",
  "trust_score": 0, // A score from 0 (Definite Fraud) to 100 (Completely Safe)
  "risk_factors": [
    "List specific red flags found, or leave empty if safe"
  ],
  "pros": [
    "List specific positive signals or indicators of legitimacy, or leave empty if none"
  ],
  "missing_genuine_factors": [
    "List specific standard details that are missing from this posting (e.g., 'Missing official company email domain', 'Missing physical office address'), or leave empty if complete and safe"
  ],
  "analysis_summary": "A concise, conversational 2-sentence breakdown explaining the verdict to a fresher.",
  "action_item": "Clear advice for the user (e.g., 'Safe to apply via official portal' or 'Do not provide personal banking details').",
  "official_url": "The official application link or corporate career portal URL (e.g. https://careers.company.com/job-id) if listed in the posting, or the corporate website if easily identifiable, otherwise null."
}}"""

# Aggregated mock verified jobs list
VERIFIED_JOBS_DB = [
    {
        "id": "v1",
        "title": "Junior Frontend Developer",
        "company": "TechNova Solutions",
        "location": "Remote (US/Canada)",
        "salary": "$65,000 - $80,000 / year",
        "description": "We are looking for a Junior Frontend Developer proficient in HTML, CSS, and modern JavaScript. You will collaborate with design and engineering teams to build beautiful user interfaces.",
        "url": "https://technova.io/careers/junior-frontend-dev",
        "trust_score": 98,
        "verdict": "SAFE",
        "posted_date": "1 day ago"
    },
    {
        "id": "v2",
        "title": "Associate Quality Assurance Engineer",
        "company": "SecureSync Labs",
        "location": "Boston, MA (Hybrid)",
        "salary": "$70,000 - $85,000 / year",
        "description": "SecureSync is looking for an Associate QA Engineer. You will run automated tests, document issues, and participate in security posture updates. Familiarity with Python or JS is a plus.",
        "url": "https://securesync.com/jobs/associate-qa",
        "trust_score": 95,
        "verdict": "SAFE",
        "posted_date": "3 days ago"
    },
    {
        "id": "v3",
        "title": "Graduate Data Analyst",
        "company": "Aether Analytics",
        "location": "London, UK",
        "salary": "£38,000 - £45,000 / year",
        "description": "Join our intelligence division as a Graduate Data Analyst. You will assist in extracting, transforming, and loading clean client reporting datasets. Knowledge of SQL and Tableau is desired.",
        "url": "https://aetheranalytics.co.uk/careers/graduate-analyst",
        "trust_score": 97,
        "verdict": "SAFE",
        "posted_date": "Just now"
    },
    {
        "id": "v4",
        "title": "Software Engineer",
        "company": "Sadhana it solutions",
        "location": "Hyderabad, India (Hybrid)",
        "salary": "₹4,00,000 - ₹6,00,000 / year",
        "description": "Join our engineering team to design, build, and deploy robust software solutions. Work closely with product management and dev teams using Agile practices. Contact Amulya Velpuri at jobs@sadhanaitsolutions.com.",
        "url": "https://sadhanaitsolutions.com/careers",
        "trust_score": 96,
        "verdict": "SAFE",
        "posted_date": "1 day ago"
    },
    {
        "id": "v5",
        "title": "Software Engineer",
        "company": "Caplix technologies",
        "location": "Bangalore, India (Hybrid)",
        "salary": "₹5,00,000 - ₹8,00,000 / year",
        "description": "Caplix technologies is seeking a Software Engineer proficient in React and Node.js. Build responsive web platforms and coordinate on API integrations. Contact Mousumi Malla at hr@caplixtechnologies.com.",
        "url": "https://caplixtechnologies.com/careers",
        "trust_score": 95,
        "verdict": "SAFE",
        "posted_date": "2 days ago"
    },
    {
        "id": "v6",
        "title": "Data Mining Intern",
        "company": "GAOTek",
        "location": "Remote (India)",
        "salary": "Unpaid (Internship)",
        "description": "Excellent entry-level remote internship with GAOTek. Conduct data mining, analyze large datasets, and assist leads in developing corporate analytics reports. Contact Sherya Agrawal at HR-IND-DEPT1@thegaogroup.com.",
        "url": "https://gaotek.com/careers",
        "trust_score": 92,
        "verdict": "SAFE",
        "posted_date": "3 days ago"
    },
    {
        "id": "v7",
        "title": "Data Analyst",
        "company": "Wyreflow Technologies",
        "location": "Noida, India (Hybrid)",
        "salary": "₹3,50,000 - ₹5,00,000 / year",
        "description": "Join our business intelligence unit as a Data Analyst. Leverage Excel, SQL, and powerBI tools to compile weekly operations statistics. Contact Rajini kumari at careers@wyreflow.com.",
        "url": "https://wyreflow.com/careers",
        "trust_score": 94,
        "verdict": "SAFE",
        "posted_date": "Just now"
    },
    {
        "id": "v8",
        "title": "PYTHON DEVELOPER INTERN",
        "company": "keshava elite projects",
        "location": "Remote (India)",
        "salary": "₹15,000 - ₹25,000 / month",
        "description": "Seeking a Python Developer Intern to assist in back-end logic implementation and script optimization tasks. Must have basic knowledge of Django or Flask. Contact HR at hr@keshavaeliteprojects.in.",
        "url": "https://keshavaeliteprojects.in/careers",
        "trust_score": 93,
        "verdict": "SAFE",
        "posted_date": "4 days ago"
    },
    {
        "id": "v9",
        "title": "Python Developer",
        "company": "Crest win",
        "location": "Chennai, India (Hybrid)",
        "salary": "₹4,50,000 - ₹7,00,000 / year",
        "description": "Build scalable server-side systems and write robust Python routines. Implement data processing models and database structures. Contact Subhi A at hr@crestwin.in.",
        "url": "https://crestwin.in/careers",
        "trust_score": 94,
        "verdict": "SAFE",
        "posted_date": "12 hours ago"
    },
    {
        "id": "v10",
        "title": "AI/ML Engineer",
        "company": "One step greener",
        "location": "Delhi, India (Hybrid)",
        "salary": "₹6,00,000 - ₹9,50,000 / year",
        "description": "One step greener is hiring an AI/ML Engineer to train predictive neural models. Work with TensorFlow/PyTorch on green tech intelligence. Contact Mehak Tak at hiring@onestepgreener.org.",
        "url": "https://onestepgreener.org/careers",
        "trust_score": 96,
        "verdict": "SAFE",
        "posted_date": "5 hours ago"
    },
    {
        "id": "v11",
        "title": "FULL STACK DEVELOPER",
        "company": "uptech tree india pvt ltd",
        "location": "Pune, India (Hybrid)",
        "salary": "₹5,50,000 - ₹8,50,000 / year",
        "description": "Seeking an experienced Full Stack Developer for responsive frontend React application components and backend REST endpoints. Contact Ketaki Kirpal at ketaki@uptechtree.com.",
        "url": "https://uptechtree.com/careers",
        "trust_score": 95,
        "verdict": "SAFE",
        "posted_date": "2 days ago"
    },
    {
        "id": "v12",
        "title": "Python Developer Intern",
        "company": "Run Elix technologies",
        "location": "Remote (India)",
        "salary": "₹12,000 - ₹18,000 / month",
        "description": "Assist in scripting, database operations, and automated test scenarios. Excellent opportunity to grow into a junior developer role. Contact Srinivas kotakonda at hr@runelix.com.",
        "url": "https://runelix.com/careers",
        "trust_score": 93,
        "verdict": "SAFE",
        "posted_date": "1 day ago"
    }
]

def clean_html(raw_html: str) -> str:
    """Helper to remove HTML tags and boil down to readable text."""
    cleanr = re.compile('<.*?>|&([a-z0-9]+|#[0-9]+|#x[0-9a-f]+);')
    cleantext = re.sub(cleanr, ' ', raw_html)
    # Condense white space
    cleantext = re.sub(r'\s+', ' ', cleantext).strip()
    return cleantext

def fetch_url_text(url: str) -> str:
    """Fetch URL and clean contents to feed the LLM/Simulation engine."""
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
        res = requests.get(url, headers=headers, timeout=10)
        if res.status_code == 200:
            return clean_html(res.text)[:4000] # Limit to 4000 chars
        else:
            return f"Failed to fetch content from URL. Status Code: {res.status_code}"
    except Exception as e:
        return f"Error connecting to URL: {str(e)}"

def extract_redirect_url(text: str, request_url: Optional[str] = None) -> Optional[str]:
    """Extract or infer the official redirect URL for safe application."""
    if request_url and request_url.strip() and not request_url.startswith("http://preview.extension"):
        return request_url.strip()

    # 1. Try to find standard URLs using regex
    urls = re.findall(r'(https?://[^\s<>"]+|www\.[^\s<>"]+|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/[^\s<>"]*)', text)
    for url in urls:
        url_lower = url.lower()
        # Avoid generic/shady domains and emails
        if any(term in url_lower for term in ["gmail", "yahoo", "hotmail", "telegram", "t.me", "wa.me", "whatsapp"]):
            continue
        
        # Clean the matched URL
        if url.startswith('www.'):
            url = 'https://' + url
        elif not url.startswith('http'):
            url = 'https://' + url
        return url

    # 2. Heuristic fallback based on known company keywords
    text_lower = text.lower()
    if "microsoft" in text_lower:
        return "https://careers.microsoft.com"
    elif "google" in text_lower:
        return "https://careers.google.com"
    elif "amazon" in text_lower:
        return "https://amazon.jobs"
    elif "apple" in text_lower:
        return "https://www.apple.com/careers"
    elif "netflix" in text_lower:
        return "https://jobs.netflix.com"
    elif "meta" in text_lower:
        return "https://www.metacareers.com"
    elif "technova" in text_lower:
        return "https://technova.io/careers/junior-frontend-dev"
    elif "securesync" in text_lower:
        return "https://securesync.com/jobs/associate-qa"
    elif "aether" in text_lower:
        return "https://aetheranalytics.co.uk/careers/graduate-analyst"

    return "https://careers.google.com" # Absolute fallback

def calculate_dynamic_score(text: str, url: str = None) -> dict:
    text_lower = (text or "").lower()
    url_lower = (url or "").lower()
    
    # Insufficient/Invalid input validation check
    words = text_lower.split()
    job_keywords = ["job", "hiring", "look", "role", "work", "apply", "engineer", "assistant", "position", "candidate", 
                    "responsibilities", "salary", "pay", "hour", "year", "company", "team", "experience", "skills", 
                    "intern", "developer", "analyst", "clerk", "manager", "staff", "google", "microsoft", "amazon", "apple", "netflix", "meta"]
    
    is_insufficient = False
    if len(text_lower.strip()) < 40:
        is_insufficient = True
    elif len(words) < 6:
        is_insufficient = True
    elif not any(kw in text_lower for kw in job_keywords) and len(text_lower) < 150:
        is_insufficient = True
        
    if is_insufficient:
        return {
            "verdict": "SUSPICION",
            "trust_score": 0,
            "risk_factors": ["Invalid/Insufficient Input: The pasted content is too short or does not contain recognizable job details."],
            "pros": [],
            "missing_genuine_factors": ["Missing all standard job description elements."],
            "analysis_summary": "The input text is insufficient for a fraud scan. Please paste a complete job description (containing company name, role, responsibilities, or contact channels) to perform a forensic audit.",
            "action_item": "Please provide a valid job description containing realistic company and role parameters."
        }

    score = 75  # baseline
    risk_factors = []
    pros = []
    missing_genuine_factors = []
    
    # 1. Financial red flags
    payment_keywords = [
        "upfront fee", "licensing fee", "training fee", "equipment deposit", 
        "refundable deposit", "bitcoin deposit", "crypto deposit", "deposit required",
        "send checks to purchase", "buy office equipment", "pay for software",
        "refundable training", "purchase code", "deposit check", "processing invoices",
        "invoice processing", "process payments"
    ]
    if any(kw in text_lower for kw in payment_keywords):
        score -= 35
        risk_factors.append("Financial Red Flag: Request for upfront equipment purchase or mandatory paid fees.")
    else:
        pros.append("Free recruitment: No requests for fees or equipment deposits.")
        
    # 2. Communication Risk
    chat_keywords = [
        "telegram", "whatsapp", "wa.me", "t.me", "signal app", 
        "skype interview", "skype chat", "google hangouts"
    ]
    if any(kw in text_lower for kw in chat_keywords):
        score -= 25
        risk_factors.append("Communication Risk: Relies on chat apps (Telegram, WhatsApp) instead of official channels.")
    else:
        pros.append("Standard contact: No requests for off-platform messaging app interviews.")
        
    # 3. Email Domain Risk
    generic_emails = [
        "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", 
        "yandex.com", "mail.com", "protonmail.com", "zoho.com"
    ]
    email_matches = re.findall(r'[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})', text_lower)
    uses_generic = any(any(domain in email for domain in generic_emails) for email in email_matches)
    if uses_generic or any(domain in text_lower for domain in ["@gmail.com", "@yahoo.com", "@hotmail.com", "@outlook.com"]):
        score -= 20
        risk_factors.append("Email Domain Risk: Job contact uses a public/free email domain (Gmail, Yahoo, etc.) instead of corporate email.")
        missing_genuine_factors.append("Missing official corporate email handle.")
    else:
        pros.append("Professional layout: Avoids free public email handles for recruitment.")
        
    # 4. Vagueness & Hyperbole
    vague_keywords = [
        "no experience needed", "no experience required", "quick cash", 
        "unlimited earning", "make $5000/week", "earn $1000/week", 
        "make $500/day", "earn $35/hr", "deposit required for training",
        "quick money", "work from your home office", "earn quick income"
    ]
    if any(kw in text_lower for kw in vague_keywords):
        score -= 15
        risk_factors.append("Vagueness & Hyperbole: Unrealistic compensation promises or vague job descriptions.")
    else:
        pros.append("Detailed scope: Avoids unrealistic salary promises or 'quick cash' labels.")
        
    # 5. Positive signals
    corporate_keywords = [
        "google", "microsoft", "amazon", "apple", "netflix", "meta", "cognizant", "crowdstrike",
        "sadhana it", "caplix", "gaotek", "wyreflow", "keshava elite", "crest win", 
        "one step greener", "uptech tree", "run elix"
    ]
    if any(corp in text_lower for corp in corporate_keywords):
        score += 20
        pros.append("Brand verification: Matches known corporate or tech agency name.")
    else:
        missing_genuine_factors.append("Missing verified company domain/brand registration matching in active lists.")
        
    # Professional terms
    professional_keywords = [
        "responsibilities", "qualifications", "requirements", 
        "bachelor's degree", "equivalent practical experience", 
        "equal opportunity employer", "collaborate with", "minimum qualifications"
    ]
    matched_prof = sum(1 for kw in professional_keywords if kw in text_lower)
    if matched_prof >= 3:
        score += 15
        pros.append("Structured format: Features complete corporate requirements and qualifications.")
    elif matched_prof >= 1:
        score += 5
    else:
        missing_genuine_factors.append("Missing formal qualifications or structural experience requirements.")
        
    # Official URL signals
    if "careers." in url_lower or "jobs." in url_lower or "careers.company.com" in text_lower or ".gov" in url_lower:
        score += 15
        pros.append("Official channel: Redirects or links to a registered careers subdomain.")
    else:
        missing_genuine_factors.append("Missing explicit verified redirect subdomain reference.")
        
    # Capping score
    score = max(0, min(100, score))
    
    # Verdict
    if score >= 80:
        verdict = "SAFE"
    elif score < 40:
        verdict = "FRAUD"
    else:
        verdict = "SUSPICION"
        
    # Analysis summary & action item
    if verdict == "SAFE":
        analysis_summary = "This job posting shows clear, trustworthy signals. The layout, company details, and application channels match standardized professional company channels."
        action_item = "Safe to apply. Submit your application directly through the official company careers page."
    elif verdict == "FRAUD":
        analysis_summary = "High-risk fraud patterns detected! The posting requires upfront financial payment, equipment deposits, or uses informal chat-based recruitment."
        action_item = "DO NOT pay any fees, buy equipment, or share banking/identity details. Cease contact immediately."
    else:
        analysis_summary = "This job posting contains minor anomalies or vague information. While not definitively fraudulent, it lacks clear corporate verification indicators."
        action_item = "Proceed with caution. Verify the company name and request an official application link before submitting sensitive data."
        
    return {
        "verdict": verdict,
        "trust_score": score,
        "risk_factors": risk_factors,
        "pros": pros,
        "missing_genuine_factors": missing_genuine_factors,
        "analysis_summary": analysis_summary,
        "action_item": action_item
    }

def run_local_simulator(text: str, url: str = None) -> dict:
    """A rule-based classification engine to simulate the model response."""
    return calculate_dynamic_score(text, url)

@app.post("/api/scan", response_model=ScanResponse)
async def scan_job(request: ScanRequest = Body(...)):
    # Prepare text payload to analyze
    scan_text = ""
    
    if request.text:
        scan_text = request.text
    elif request.url:
        # Fetch the content of the URL
        scan_text = f"Source URL: {request.url}\n\n"
        page_text = fetch_url_text(request.url)
        scan_text += page_text
    elif request.image_data:
        # Mock OCR description parsing
        scan_text = "MOCK SCREENSHOT DATA: URGENT REMOTE ASSISTANT NEEDED immediately. Pay $35/hr. Contact joboffer-help@yahoo.com to receive instructions. Deposit required for training equipment."
    else:
        raise HTTPException(status_code=400, detail="Missing scanning input (text, url, or image_data).")

    # If key is missing or is explicitly simulation, return local analysis
    if is_simulation_mode:
        sim_res = run_local_simulator(scan_text, request.url)
        redirect_url = extract_redirect_url(scan_text, request.url)
        return ScanResponse(
            verdict=sim_res["verdict"],
            trust_score=sim_res["trust_score"],
            risk_factors=sim_res["risk_factors"],
            pros=sim_res["pros"],
            missing_genuine_factors=sim_res["missing_genuine_factors"],
            analysis_summary=sim_res["analysis_summary"],
            action_item=sim_res["action_item"],
            mode="simulated",
            redirect_url=redirect_url
        )
        
    try:
        # Live Gemini API Call
        prompt = MASTER_PROMPT_TEMPLATE.format(job_data=scan_text)
        
        # Configure model and generation settings to enforce JSON output
        model = genai.GenerativeModel(
            model_name="gemini-1.5-flash",
            generation_config={"response_mime_type": "application/json"}
        )
        
        response = model.generate_content(prompt)
        response_text = response.text.strip()
        
        # Attempt to parse json
        try:
            parsed_data = json.loads(response_text)
            
            # Extract official link from Gemini response if parsed, otherwise fallback to local regex
            official_url = parsed_data.get("official_url")
            if not official_url or str(official_url).lower() == "null" or str(official_url).lower() == "none":
                official_url = extract_redirect_url(scan_text, request.url)
            
            # Enforce schema fields
            return ScanResponse(
                verdict=parsed_data.get("verdict", "SUSPICION").upper(),
                trust_score=int(parsed_data.get("trust_score", 50)),
                risk_factors=parsed_data.get("risk_factors", []),
                pros=parsed_data.get("pros", []),
                missing_genuine_factors=parsed_data.get("missing_genuine_factors", []),
                analysis_summary=parsed_data.get("analysis_summary", "Job post reviewed by Gemini Antigravity."),
                action_item=parsed_data.get("action_item", "Proceed with appropriate caution."),
                mode="live",
                redirect_url=official_url
            )
        except Exception as json_err:
            # Fallback if Gemini returned malformed JSON
            print(f"Failed to parse Gemini output as JSON. Output was: {response_text}. Error: {json_err}")
            # Try a simple text search or regex extraction, or fallback to simulator
            sim_res = run_local_simulator(scan_text, request.url)
            redirect_url = extract_redirect_url(scan_text, request.url)
            return ScanResponse(
                verdict=sim_res["verdict"],
                trust_score=sim_res["trust_score"],
                risk_factors=sim_res["risk_factors"] + [f"System parsed fallback due to format issue: {str(json_err)}"],
                pros=sim_res["pros"],
                missing_genuine_factors=sim_res["missing_genuine_factors"],
                analysis_summary=sim_res["analysis_summary"],
                action_item=sim_res["action_item"],
                mode="live_fallback",
                redirect_url=redirect_url
            )
            
    except Exception as e:
        print(f"Gemini API Error: {str(e)}")
        # If API fails, fall back to simulator
        sim_res = run_local_simulator(scan_text, request.url)
        redirect_url = extract_redirect_url(scan_text, request.url)
        return ScanResponse(
            verdict=sim_res["verdict"],
            trust_score=sim_res["trust_score"],
            risk_factors=sim_res["risk_factors"] + [f"Gemini API Connection failed, running offline rules: {str(e)}"],
            pros=sim_res["pros"],
            missing_genuine_factors=sim_res["missing_genuine_factors"],
            analysis_summary=sim_res["analysis_summary"],
            action_item=sim_res["action_item"],
            mode="offline_fallback",
            redirect_url=redirect_url
        )

@app.get("/api/verified-jobs")
async def get_verified_jobs():
    return VERIFIED_JOBS_DB

# Mount static frontend
frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))
if os.path.exists(frontend_dir):
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
else:
    print(f"Warning: Static frontend directory not found at: {frontend_dir}")
