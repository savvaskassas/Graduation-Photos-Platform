from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.models.face_detection import FaceDetectionResponse, DetectedFace, BoundingBox
from app.services.face_service import face_service
import tempfile
import os
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title="Face Detection Service",
    description="Microservice for face detection and embedding extraction",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify exact origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "service": "Face Detection Service",
        "version": "1.0.0",
        "status": "running"
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy"}


@app.post("/process-photo", response_model=FaceDetectionResponse)
async def process_photo(file: UploadFile = File(...)):
    """
    Process an uploaded photo to detect faces and extract embeddings
    
    Args:
        file: Uploaded image file
        
    Returns:
        Face detection results with bounding boxes and embeddings
    """
    try:
        # Validate file type
        if not file.content_type.startswith('image/'):
            raise HTTPException(
                status_code=400,
                detail="Invalid file type. Only images are allowed."
            )

        # Save uploaded file to temporary location
        with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as tmp_file:
            content = await file.read()
            tmp_file.write(content)
            tmp_file_path = tmp_file.name

        try:
            # Process the image
            detected_faces = face_service.detect_faces(tmp_file_path)

            # Convert to response format
            faces = [
                DetectedFace(
                    faceIndex=face['faceIndex'],
                    boundingBox=BoundingBox(**face['boundingBox']),
                    confidence=face['confidence'],
                    embeddingVector=face['embeddingVector']
                )
                for face in detected_faces
            ]

            return FaceDetectionResponse(
                success=True,
                faces=faces
            )

        finally:
            # Clean up temporary file
            if os.path.exists(tmp_file_path):
                os.unlink(tmp_file_path)

    except Exception as e:
        logger.error(f"Error processing photo: {e}")
        return FaceDetectionResponse(
            success=False,
            faces=[],
            error=str(e)
        )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
