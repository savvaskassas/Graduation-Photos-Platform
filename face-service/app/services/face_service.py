import cv2
import numpy as np
from insightface.app import FaceAnalysis
from typing import List, Tuple
import logging

logger = logging.getLogger(__name__)


class FaceService:
    def __init__(self):
        """Initialize face detection service with InsightFace"""
        try:
            self.app = FaceAnalysis(
                name='buffalo_l',
                providers=['CPUExecutionProvider']
            )
            self.app.prepare(ctx_id=0, det_size=(640, 640))
            logger.info("Face detection service initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize face detection: {e}")
            # Fallback to mock mode
            self.app = None
            logger.warning("Running in MOCK mode - replace with real model in production")

    def detect_faces(self, image_path: str) -> List[dict]:
        """
        Detect faces in an image and extract embeddings
        
        Args:
            image_path: Path to image file
            
        Returns:
            List of detected faces with bounding boxes and embeddings
        """
        try:
            # Read image
            img = cv2.imread(image_path)
            if img is None:
                raise ValueError("Could not read image")

            # Use InsightFace for detection if available
            if self.app is not None:
                faces = self.app.get(img)
                return self._process_insightface_results(faces)
            else:
                # Mock response for development
                return self._mock_face_detection(img)

        except Exception as e:
            logger.error(f"Error detecting faces: {e}")
            raise

    def _process_insightface_results(self, faces) -> List[dict]:
        """Process InsightFace detection results"""
        results = []
        
        for idx, face in enumerate(faces):
            bbox = face.bbox.astype(int)
            embedding = face.embedding.tolist()
            
            results.append({
                'faceIndex': idx,
                'boundingBox': {
                    'x': int(bbox[0]),
                    'y': int(bbox[1]),
                    'width': int(bbox[2] - bbox[0]),
                    'height': int(bbox[3] - bbox[1])
                },
                'confidence': float(face.det_score),
                'embeddingVector': embedding
            })
        
        return results

    def _mock_face_detection(self, img) -> List[dict]:
        """
        Mock face detection for development/testing
        In production, replace this with actual face detection
        """
        height, width = img.shape[:2]
        
        # Use OpenCV's Haar Cascade for basic face detection
        face_cascade = cv2.CascadeClassifier(
            cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
        )
        
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(
            gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30)
        )
        
        if len(faces) == 0:
            return []
        
        results = []
        for idx, (x, y, w, h) in enumerate(faces):
            # Generate a mock embedding (512-dimensional vector)
            # In production, this would be a real face embedding
            mock_embedding = np.random.randn(512).tolist()
            
            results.append({
                'faceIndex': idx,
                'boundingBox': {
                    'x': int(x),
                    'y': int(y),
                    'width': int(w),
                    'height': int(h)
                },
                'confidence': 0.95,  # Mock confidence
                'embeddingVector': mock_embedding
            })
        
        return results


# Global instance
face_service = FaceService()
