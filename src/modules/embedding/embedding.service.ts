import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CohereClient } from 'cohere-ai';

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly cohere: CohereClient;
  private readonly model: string;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('cohere.apiKey');
    if (!apiKey) {
      throw new Error('Cohere API key is not configured');
    }

    this.cohere = new CohereClient({
      token: apiKey,
    });

    this.model = this.configService.get<string>('cohere.model');
    this.logger.log(`Initialized Cohere with model: ${this.model}`);
  }

  async embedText(text: string): Promise<number[]> {
    try {
      const response = await this.cohere.embed({
        texts: [text],
        model: this.model,
        inputType: 'search_document',
      });

      return response.embeddings[0];
    } catch (error) {
      this.logger.error(`Failed to generate embedding: ${error.message}`);
      throw error;
    }
  }

  async embedQuery(query: string): Promise<number[]> {
    try {
      const response = await this.cohere.embed({
        texts: [query],
        model: this.model,
        inputType: 'search_query',
      });

      return response.embeddings[0];
    } catch (error) {
      this.logger.error(`Failed to generate query embedding: ${error.message}`);
      throw error;
    }
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    try {
      const response = await this.cohere.embed({
        texts,
        model: this.model,
        inputType: 'search_document',
      });

      return response.embeddings as number[][];
    } catch (error) {
      this.logger.error(
        `Failed to generate batch embeddings: ${error.message}`,
      );
      throw error;
    }
  }
}
