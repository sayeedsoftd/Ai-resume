from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.database.session import engine
from app.database.base import Base
from app.api.v1.api_router import api_router
from app.utils.logger import logger

# Initialize FastAPI application
app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
)

# CORS Middleware configuration (supports localhost, env origins, and Vercel deployments)
cors_origins = list(
    dict.fromkeys(
        [
            "http://localhost:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5173",
            "http://127.0.0.1:5174",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            *[o.rstrip("/") for o in settings.BACKEND_CORS_ORIGINS if o],
            *([settings.FRONTEND_URL.rstrip("/")] if settings.FRONTEND_URL else []),
        ]
    )
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=r"^(http:\/\/(localhost|127\.0\.0\.1):(517[3-9]|3000)|https:\/\/[a-zA-Z0-9-]+\.vercel\.app)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure upload folders exist
settings.resume_upload_dir
settings.kyc_upload_dir
settings.avatar_upload_dir
settings.photos_upload_dir
settings.video_pitches_upload_dir

# Mount static files for uploads
app.mount("/uploads", StaticFiles(directory=str(settings.UPLOAD_DIR)), name="uploads")

# Include API v1 Router
app.include_router(api_router, prefix=settings.API_V1_STR)

# Ensure Offer Letters router is directly accessible on standard and direct prefixes
from app.api.v1.endpoints import offer_letters
app.include_router(offer_letters.router, prefix=f"{settings.API_V1_STR}/offer-letters", tags=["offer-letters"])
app.include_router(offer_letters.router, prefix="/offer-letters", tags=["offer-letters-direct"])


@app.on_event("startup")
def on_startup():
    logger.info(f"Starting {settings.PROJECT_NAME} in {settings.ENVIRONMENT} mode.")
    from app.database.init_db import init_db_and_seed
    init_db_and_seed()


@app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
def root():
    """Redirect root path to interactive Swagger documentation."""
    return RedirectResponse(url=f"{settings.API_V1_STR}/docs")


@app.get("/health", tags=["Health"])
def health_check():
    """Service health and liveness probe."""
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "environment": settings.ENVIRONMENT,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
