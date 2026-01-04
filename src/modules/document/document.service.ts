import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as pdfParse from 'pdf-parse';
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { EmbeddingService } from '../embedding/embedding.service';
import { VectorStoreService } from '../vector-store/vector-store.service';
import * as fs from 'fs/promises';

@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStoreService: VectorStoreService,
    private readonly configService: ConfigService,
  ) {}

  async processDocument(
    courseId: string,
    documentId: string,
    fileUrl: string,
    mimeType: string,
  ): Promise<void> {
    try {
      this.logger.log(
        `Processing document: ${documentId} for course: ${courseId}`,
      );

      // 1. Extract text from file
      const text = await this.extractText(fileUrl, mimeType);

      // 2. Split text into chunks
      const chunks = await this.chunkText(text);

      // 3. Generate embeddings for each chunk
      const chunksWithEmbeddings = await this.generateEmbeddings(chunks);

      // 4. Save to vector store
      const fileName = fileUrl.split('/').pop();
      await this.vectorStoreService.saveChunks(
        courseId,
        documentId,
        fileName,
        fileUrl,
        chunksWithEmbeddings,
      );

      this.logger.log(`Successfully processed document: ${documentId}`);
    } catch (error) {
      this.logger.error(
        `Failed to process document ${documentId}: ${error.message}`,
      );
      throw error;
    }
  }

  private async extractText(
    fileUrl: string,
    mimeType: string,
  ): Promise<string> {
    try {
      let buffer: Buffer;

      // Check if it's a local file or remote file
      if (fileUrl.startsWith('file://')) {
        // Local file in development
        const filePath = fileUrl.replace('file://', '');
        buffer = await fs.readFile(filePath);
      } else {
        // Remote file (GCS) in production
        const response = await fetch(fileUrl);
        const arrayBuffer = await response.arrayBuffer();
        buffer = Buffer.from(arrayBuffer);
      }

      if (mimeType === 'application/pdf') {
        const data = await pdfParse(buffer);
        return data.text;
      } else if (mimeType === 'text/plain') {
        return buffer.toString('utf-8');
      } else {
        throw new Error(`Unsupported file type: ${mimeType}`);
      }
    } catch (error) {
      this.logger.error(`Failed to extract text: ${error.message}`);
      throw error;
    }
  }

  private async chunkText(text: string): Promise<string[]> {
    const chunkSize = this.configService.get<number>('chunking.chunkSize');
    const chunkOverlap = this.configService.get<number>(
      'chunking.chunkOverlap',
    );

    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize,
      chunkOverlap,
      separators: ['\n\n', '\n', '. ', ' ', ''],
    });

    const chunks = await splitter.splitText(text);
    this.logger.log(`Split text into ${chunks.length} chunks`);

    return chunks;
  }

  private async generateEmbeddings(chunks: string[]): Promise<
    Array<{
      content: string;
      embedding: number[];
      chunkIndex: number;
    }>
  > {
    const chunksWithEmbeddings = [];

    for (let i = 0; i < chunks.length; i++) {
      const embedding = await this.embeddingService.embedText(chunks[i]);
      chunksWithEmbeddings.push({
        content: chunks[i],
        embedding,
        chunkIndex: i,
      });

      this.logger.log(
        `Generated embedding for chunk ${i + 1}/${chunks.length}`,
      );
    }

    return chunksWithEmbeddings;
  }
}
