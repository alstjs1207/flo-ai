import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Storage } from '@google-cloud/storage';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);
  private readonly storage: Storage;
  private readonly bucketName: string;
  private readonly enableRemoteStorage: boolean;
  private readonly localUploadPath: string;

  constructor(private configService: ConfigService) {
    this.enableRemoteStorage = this.configService.get<boolean>(
      'storage.enableRemoteStorage',
    );
    this.localUploadPath = this.configService.get<string>(
      'storage.localUploadPath',
    );

    if (this.enableRemoteStorage) {
      // Production: Use GCS
      const projectId = this.configService.get<string>('gcs.projectId');
      const keyFilename = this.configService.get<string>('gcs.keyFilename');

      this.storage = new Storage({
        projectId,
        keyFilename,
      });

      this.bucketName = this.configService.get<string>('gcs.bucketName');
      this.logger.log(`Initialized GCS with bucket: ${this.bucketName}`);
    } else {
      // Development: Use local storage
      this.logger.log(
        `Using local storage at: ${this.localUploadPath} (development mode)`,
      );
    }
  }

  async uploadFile(
    file: Express.Multer.File,
  ): Promise<{ fileUrl: string; key: string }> {
    const fileExtension = file.originalname.split('.').pop();
    const randomName = crypto.randomBytes(16).toString('hex');
    const key = `documents/${randomName}.${fileExtension}`;

    if (this.enableRemoteStorage) {
      return this.uploadToGCS(file, key);
    } else {
      return this.saveToLocal(file, key);
    }
  }

  private async uploadToGCS(
    file: Express.Multer.File,
    key: string,
  ): Promise<{ fileUrl: string; key: string }> {
    try {
      const bucket = this.storage.bucket(this.bucketName);
      const blob = bucket.file(key);

      await blob.save(file.buffer, {
        metadata: {
          contentType: file.mimetype,
        },
      });

      // Make the file public (optional, depending on your needs)
      // await blob.makePublic();

      const fileUrl = `https://storage.googleapis.com/${this.bucketName}/${key}`;

      this.logger.log(`File uploaded to GCS: ${fileUrl}`);

      return { fileUrl, key };
    } catch (error) {
      this.logger.error(`Failed to upload file to GCS: ${error.message}`);
      throw error;
    }
  }

  private async saveToLocal(
    file: Express.Multer.File,
    key: string,
  ): Promise<{ fileUrl: string; key: string }> {
    try {
      // Ensure upload directory exists
      const fullPath = path.join(this.localUploadPath, key);
      const dir = path.dirname(fullPath);

      await fs.mkdir(dir, { recursive: true });

      // Save file
      await fs.writeFile(fullPath, file.buffer);

      // For local development, we'll use a file:// URL or relative path
      const fileUrl = `file://${path.resolve(fullPath)}`;

      this.logger.log(`File saved locally: ${fullPath}`);

      return { fileUrl, key };
    } catch (error) {
      this.logger.error(`Failed to save file locally: ${error.message}`);
      throw error;
    }
  }

  async getFileBuffer(fileUrl: string): Promise<Buffer> {
    if (this.enableRemoteStorage) {
      // Download from GCS
      const fileName = fileUrl.split('/').pop();
      const bucket = this.storage.bucket(this.bucketName);
      const file = bucket.file(`documents/${fileName}`);
      const [buffer] = await file.download();
      return buffer;
    } else {
      // Read from local filesystem
      const filePath = fileUrl.replace('file://', '');
      return await fs.readFile(filePath);
    }
  }

  validateFile(file: Express.Multer.File): { valid: boolean; error?: string } {
    const allowedMimeTypes = ['application/pdf', 'text/plain'];
    const maxSize = 10 * 1024 * 1024; // 10MB

    if (!allowedMimeTypes.includes(file.mimetype)) {
      return {
        valid: false,
        error: 'Invalid file type. Only PDF and TXT files are allowed.',
      };
    }

    if (file.size > maxSize) {
      return {
        valid: false,
        error: 'File size exceeds 10MB limit.',
      };
    }

    return { valid: true };
  }
}
