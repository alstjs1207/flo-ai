import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { UploadService } from './upload.service';
import { DocumentService } from '../document/document.service';
import { VectorStoreService } from '../vector-store/vector-store.service';
import { UploadResponseDto } from './dto/upload-response.dto';

@ApiTags('courses')
@Controller('courses')
export class UploadController {
  private readonly logger = new Logger(UploadController.name);

  constructor(
    private readonly uploadService: UploadService,
    private readonly documentService: DocumentService,
    private readonly vectorStoreService: VectorStoreService,
  ) {}

  @Post(':courseId/documents/upload')
  @ApiOperation({ summary: 'Upload a PDF or text file for a course' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @Param('courseId') courseId: string,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<UploadResponseDto> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // Validate file
    const validation = this.uploadService.validateFile(file);
    if (!validation.valid) {
      throw new BadRequestException(validation.error);
    }

    try {
      // Upload file (GCS in production, local in development)
      const { fileUrl, key } = await this.uploadService.uploadFile(file);

      // Create document record with courseId
      const document = await this.vectorStoreService.createDocument(
        courseId,
        file.originalname,
        fileUrl,
        file.mimetype,
        file.size,
      );

      // Process document asynchronously
      this.documentService
        .processDocument(
          courseId,
          document._id.toString(),
          fileUrl,
          file.mimetype,
        )
        .catch((error) => {
          this.logger.error(`Failed to process document: ${error.message}`);
          this.vectorStoreService.updateDocumentStatus(
            document._id.toString(),
            'failed',
            error.message,
          );
        });

      return {
        courseId,
        documentId: document._id.toString(),
        fileName: file.originalname,
        fileUrl,
        status: 'processing',
        message: 'File uploaded successfully. Processing in background.',
      };
    } catch (error) {
      this.logger.error(`Upload failed: ${error.message}`);
      throw new BadRequestException(`Upload failed: ${error.message}`);
    }
  }

  @Get(':courseId/documents')
  @ApiOperation({ summary: 'Get all documents for a course' })
  async getAllDocuments(@Param('courseId') courseId: string) {
    return this.vectorStoreService.getAllDocumentsByCourse(courseId);
  }

  @Get(':courseId/documents/:id')
  @ApiOperation({ summary: 'Get document by ID for a course' })
  async getDocumentById(
    @Param('courseId') courseId: string,
    @Param('id') id: string,
  ) {
    return this.vectorStoreService.getDocumentById(courseId, id);
  }

  @Delete(':courseId/documents/:id')
  @ApiOperation({ summary: 'Delete a document and its chunks from a course' })
  async deleteDocument(
    @Param('courseId') courseId: string,
    @Param('id') id: string,
  ) {
    await this.vectorStoreService.deleteDocument(courseId, id);
    return {
      message: 'Document deleted successfully',
      courseId,
      documentId: id,
    };
  }

  @Get(':courseId/stats')
  @ApiOperation({ summary: 'Get statistics for a course' })
  async getCourseStats(@Param('courseId') courseId: string) {
    return this.vectorStoreService.getCourseStats(courseId);
  }
}
