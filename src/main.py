from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()


@app.get("/")
async def root():
    return {"message": "Running"}


@app.get("/books/{book_id}/pages/{page_number}")
async def get_page(book_id: str, page_number: int):
    return {"message": book_id}
