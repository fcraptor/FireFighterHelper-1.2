from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware
import logging
import os
import json

# Import routers
from routes.baza_wiedzy import router as baza_wiedzy_router


# Create the main app
app = FastAPI(
    title="FireFighter Helper Backend",
    description="API for the Baza Wiedzy scraper.",
    version="1.0.0"
)

# Include the router in the main app
app.include_router(baza_wiedzy_router, prefix="/api")


def get_app_version_from_config():
    configured_version = os.getenv("APP_VERSION")
    if configured_version:
        return configured_version.strip()

    # Prefer published Play Store version from app-version.json so users are notified
    # only after the release is actually live in Google Play.
    published_candidates = [
        os.path.join(os.path.dirname(__file__), "..", "frontend", "assets", "app-version.json"),
        os.path.join(os.getcwd(), "frontend", "assets", "app-version.json"),
    ]

    for candidate in published_candidates:
        try:
            with open(candidate, "r", encoding="utf-8") as version_file:
                published_version = json.load(version_file).get("version")
                if published_version:
                    return str(published_version).strip()
        except (OSError, json.JSONDecodeError):
            continue

    fallback_candidates = [
        os.path.join(os.path.dirname(__file__), "..", "frontend", "app.json"),
        os.path.join(os.getcwd(), "frontend", "app.json"),
    ]

    for candidate in fallback_candidates:
        try:
            with open(candidate, "r", encoding="utf-8") as app_config:
                expo_config = json.load(app_config).get("expo", {})
                app_version = expo_config.get("version")
                if app_version:
                    return str(app_version).strip()
        except (OSError, json.JSONDecodeError):
            continue

    return "0.0.0"


@app.get("/api/app-version")
def get_app_version():
    return {
        "version": get_app_version_from_config(),
        "storeUrl": os.getenv(
            "APP_STORE_URL",
            "https://play.google.com/store/apps/details?id=com.firefighter.helper",
        ),
        "message": os.getenv(
            "APP_UPDATE_MESSAGE",
            "Dostępna jest nowa wersja aplikacji FireFighter Helper. Zaktualizuj aplikację, aby korzystać z najnowszych funkcji i poprawek.",
        ),
    }


app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
