from fastapi import FastAPI
from fastapi.responses import FileResponse


app = FastAPI()


@app.get("/image")
def get_image():

    return FileResponse(
        path="image.jpg",
        media_type="image/jpeg"
    )