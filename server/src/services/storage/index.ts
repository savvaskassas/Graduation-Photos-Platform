import { LocalStorageService } from './local-storage.service';
import { S3StorageService } from './s3-storage.service';
import { StorageService } from './storage.service';

const storageType = process.env.STORAGE_TYPE || 'local';
const uploadDir = process.env.UPLOAD_DIR || 'uploads';
const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}`;

let storageService: StorageService;

switch (storageType) {
  case 'local':
    storageService = new LocalStorageService(uploadDir, baseUrl);
    break;
  case 's3':
    storageService = new S3StorageService();
    break;
  default:
    storageService = new LocalStorageService(uploadDir, baseUrl);
}

export default storageService;
