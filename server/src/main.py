from fastapi import FastAPI
from pydantic import BaseModel, Field

from services import DictionaryService

dictionary_service = DictionaryService(from_lang="es-ar", to_lang="en-us")

app = FastAPI()

class GetDefinition(BaseModel):
    from_lang = Field(alias="fromLang")
    to_lang = Field(alias="toLang")

@app.get("/")
async def root():
    return {"body": "Running"}


@app.get("/books/{book_id}/pages/{page_number}")
async def get_page(book_id: str, page_number: int):
    return {"body": book_id}

@app.get("/definition/{word}")
async def get_definition(word: str):
    # GetDefinition
    return {"word": word, "fromLang": "", "definition": word}
