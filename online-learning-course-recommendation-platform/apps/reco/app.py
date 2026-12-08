from fastapi import FastAPI
from pydantic import BaseModel
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from collections import defaultdict, Counter

app = FastAPI(title="Hybrid Course Recommendation Service", version="1.0.0")
COURSES = []
EVENTS = []
VECTORIZER = None
MATRIX = None

SEED_COURSES = [
    {"id":"web-development","title":"Complete Web Development Bootcamp","desc":"HTML CSS JavaScript React frontend web development","tags":["web","html","css","javascript","react"],"skills":["HTML","CSS","JavaScript","React"]},
    {"id":"python-data-science","title":"Python for Data Science","desc":"Python pandas data analysis visualization machine learning","tags":["python","data","machine learning"],"skills":["Python","Pandas","Data Analysis"]},
    {"id":"ui-ux-design-fundamentals","title":"UI/UX Design Fundamentals","desc":"User research wireframes prototyping Figma design","tags":["design","figma","ux"],"skills":["UI Design","UX Research","Figma"]},
    {"id":"cloud-devops-essentials","title":"Cloud and DevOps Essentials","desc":"Cloud Docker containers CI CD deployment","tags":["cloud","devops","docker"],"skills":["Cloud","Docker","CI/CD"]}
]
COURSES = SEED_COURSES

def rebuild():
    global VECTORIZER, MATRIX
    if not COURSES:
        VECTORIZER, MATRIX = None, None
        return
    docs = [" ".join([c.get("title",""), c.get("desc",""), " ".join(c.get("tags",[]) or []), " ".join(c.get("skills",[]) or [])]) for c in COURSES]
    VECTORIZER = TfidfVectorizer(max_features=20000, ngram_range=(1,2), stop_words="english")
    MATRIX = VECTORIZER.fit_transform(docs)

def similar_ids(course_id, k=12):
    if MATRIX is None:
        rebuild()
    ids = [c["id"] for c in COURSES]
    if course_id not in ids:
        return []
    ix = ids.index(course_id)
    scores = cosine_similarity(MATRIX[ix], MATRIX).ravel()
    order = scores.argsort()[::-1]
    return [ids[i] for i in order if i != ix][:k]

class LoadPayload(BaseModel):
    courses: list[dict]
    events: list[dict] = []

class SkillGapPayload(BaseModel):
    user_skills: list[str] = []
    target_skills: list[str] = []
    k: int = 12

@app.get("/")
def root():
    return {"service":"course-recommender","status":"ok","courses_loaded":len(COURSES)}

@app.post("/_load")
def load(payload: LoadPayload):
    global COURSES, EVENTS
    COURSES, EVENTS = payload.courses, payload.events
    rebuild()
    return {"ok":True,"courses":len(COURSES),"events":len(EVENTS)}

@app.get("/recommend/user")
def recommend_user(user_id: str, k: int = 12):
    history = list({e.get("course_id") for e in EVENTS if e.get("user_id") == user_id and e.get("course_id")})
    counts = Counter(e.get("course_id") for e in EVENTS if e.get("course_id"))
    candidates = set()
    for cid in history:
        candidates.update(similar_ids(cid, 30))
    ranked = sorted(candidates - set(history), key=lambda cid: counts[cid], reverse=True)
    if not ranked:
        ranked = [cid for cid, _ in counts.most_common() if cid not in history]
    if not ranked:
        ranked = [c["id"] for c in COURSES if c["id"] not in history]
    return {"items":ranked[:max(1,min(k,50))], "method":"hybrid-content-and-interaction"}

@app.get("/recommend/similar")
def recommend_similar(course_id: str, k: int = 12):
    return {"items":similar_ids(course_id, max(1,min(k,50))), "method":"tfidf-cosine-similarity"}

@app.post("/recommend/skillgap")
def skill_gap(payload: SkillGapPayload):
    missing = {s.lower() for s in payload.target_skills} - {s.lower() for s in payload.user_skills}
    ranked = []
    for course in COURSES:
        skills = {s.lower() for s in course.get("skills", [])}
        match = len(skills & missing)
        if match:
            ranked.append((match, course["id"]))
    ranked.sort(reverse=True)
    return {"missing_skills":sorted(missing),"items":[cid for _,cid in ranked[:payload.k]],"method":"skill-gap-match"}

rebuild()
