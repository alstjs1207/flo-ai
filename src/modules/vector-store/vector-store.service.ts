import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { CourseDocument } from './schemas/course-document.schema';
import { CourseDocumentChunk } from './schemas/course-document-chunk.schema';

interface ChunkData {
  content: string;
  embedding: number[];
  chunkIndex: number;
  metadata?: {
    pageNumber?: number;
    startChar?: number;
    endChar?: number;
  };
}

@Injectable()
export class VectorStoreService {
  private readonly logger = new Logger(VectorStoreService.name);

  constructor(
    @InjectModel(CourseDocument.name)
    private courseDocumentModel: Model<CourseDocument>,
    @InjectModel(CourseDocumentChunk.name)
    private courseDocumentChunkModel: Model<CourseDocumentChunk>,
    private configService: ConfigService,
  ) {}

  async createDocument(
    courseId: string,
    fileName: string,
    fileUrl: string,
    fileType: string,
    fileSize: number,
  ): Promise<CourseDocument> {
    const document = new this.courseDocumentModel({
      courseId,
      fileName,
      fileUrl,
      fileType,
      fileSize,
      status: 'processing',
    });
    return document.save();
  }

  async updateDocumentStatus(
    documentId: string,
    status: string,
    errorMessage?: string,
  ): Promise<void> {
    await this.courseDocumentModel.updateOne(
      { _id: documentId },
      { status, errorMessage },
    );
  }

  async saveChunks(
    courseId: string,
    documentId: string,
    fileName: string,
    fileUrl: string,
    chunks: ChunkData[],
  ): Promise<void> {
    const chunkDocuments = chunks.map(
      (chunk) =>
        new this.courseDocumentChunkModel({
          courseId,
          documentId: new Types.ObjectId(documentId),
          chunkIndex: chunk.chunkIndex,
          content: chunk.content,
          embedding: chunk.embedding,
          metadata: {
            fileName,
            fileUrl,
            ...chunk.metadata,
          },
        }),
    );

    await this.courseDocumentChunkModel.insertMany(chunkDocuments);

    // Update total chunks count
    await this.courseDocumentModel.updateOne(
      { _id: documentId },
      { totalChunks: chunks.length, status: 'completed' },
    );

    this.logger.log(
      `Saved ${chunks.length} chunks for document ${documentId} in course ${courseId}`,
    );
  }

  async vectorSearch(
    courseId: string,
    queryEmbedding: number[],
    topK: number = 5,
  ): Promise<CourseDocumentChunk[]> {
    const searchTopK = topK || this.configService.get<number>('search.topK', 5);

    // MongoDB Atlas Vector Search aggregation with courseId filter
    const results = await this.courseDocumentChunkModel
      .aggregate([
        {
          $vectorSearch: {
            index: 'flo_vector_index', // This index must be created in MongoDB Atlas
            path: 'embedding',
            queryVector: queryEmbedding,
            numCandidates: searchTopK * 10,
            limit: searchTopK,
            filter: {
              courseId: { $eq: courseId },
            },
          },
        },
        {
          $project: {
            _id: 1,
            courseId: 1,
            documentId: 1,
            chunkIndex: 1,
            content: 1,
            metadata: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ])
      .exec();

    this.logger.log(
      `Vector search in course ${courseId} returned ${results.length} results`,
    );
    return results;
  }

  async getAllDocumentsByCourse(courseId: string): Promise<CourseDocument[]> {
    return this.courseDocumentModel
      .find({ courseId })
      .sort({ createdAt: -1 })
      .exec();
  }

  async getDocumentById(
    courseId: string,
    documentId: string,
  ): Promise<CourseDocument> {
    return this.courseDocumentModel
      .findOne({ _id: documentId, courseId })
      .exec();
  }

  async deleteDocument(courseId: string, documentId: string): Promise<void> {
    // Delete all chunks
    await this.courseDocumentChunkModel
      .deleteMany({ courseId, documentId: new Types.ObjectId(documentId) })
      .exec();

    // Delete document
    await this.courseDocumentModel
      .findOneAndDelete({ _id: documentId, courseId })
      .exec();

    this.logger.log(
      `Deleted document ${documentId} and its chunks from course ${courseId}`,
    );
  }

  async getCourseStats(courseId: string): Promise<{
    totalDocuments: number;
    totalChunks: number;
    completedDocuments: number;
    processingDocuments: number;
    failedDocuments: number;
  }> {
    const documents = await this.courseDocumentModel.find({ courseId }).exec();
    const totalChunks = await this.courseDocumentChunkModel
      .countDocuments({ courseId })
      .exec();

    return {
      totalDocuments: documents.length,
      totalChunks,
      completedDocuments: documents.filter((d) => d.status === 'completed')
        .length,
      processingDocuments: documents.filter((d) => d.status === 'processing')
        .length,
      failedDocuments: documents.filter((d) => d.status === 'failed').length,
    };
  }
}
