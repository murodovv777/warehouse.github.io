from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import sqlite3
import json
import os

app = FastAPI()

# Allow your website to talk to this server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = "warehouse_data.db"

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS users 
                 (username TEXT PRIMARY KEY, password TEXT, email TEXT, data TEXT)''')
    conn.commit()
    conn.close()

init_db()

class User(BaseModel):
    username: str
    password: str
    email: str = None

class Login(BaseModel):
    username: str
    password: str

@app.post("/register")
async def register(user: User):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    try:
        c.execute("INSERT INTO users (username, password, email, data) VALUES (?, ?, ?, ?)",
                  (user.username, user.password, user.email, "{}"))
        conn.commit()
        return {"message": "User created successfully"}
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=400, detail="Username already exists")
    finally:
        conn.close()

@app.post("/login")
async def login(login: Login):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT username, email, data FROM users WHERE username=? AND password=?", 
              (login.username, login.password))
    user = c.fetchone()
    conn.close()
    
    if user:
        return {
            "username": user[0],
            "email": user[1],
            "data": json.loads(user[2])
        }
    else:
        raise HTTPException(status_code=401, detail="Invalid username or password")

@app.post("/save_data/{username}")
async def save_data(username: str, data: dict):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("UPDATE users SET data=? WHERE username=?", (json.dumps(data), username))
    conn.commit()
    conn.close()
    return {"message": "Data saved"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
