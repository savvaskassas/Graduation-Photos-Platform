from typing import List, Optional
from pydantic import BaseModel


class BoundingBox(BaseModel):
    x: int
    y: int
    width: int
    height: int


class DetectedFace(BaseModel):
    faceIndex: int
    boundingBox: BoundingBox
    confidence: float
    embeddingVector: List[float]


class FaceDetectionResponse(BaseModel):
    success: bool
    faces: List[DetectedFace]
    error: Optional[str] = None
