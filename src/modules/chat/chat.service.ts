import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { EmbeddingService } from '../embedding/embedding.service';
import { VectorStoreService } from '../vector-store/vector-store.service';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private readonly openai: OpenAI;
  private readonly model: string;

  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStoreService: VectorStoreService,
    private readonly configService: ConfigService,
  ) {
    const apiKey = this.configService.get<string>('openai.apiKey');
    if (!apiKey) {
      throw new Error('OpenAI API key is not configured');
    }

    this.openai = new OpenAI({
      apiKey,
    });

    this.model = this.configService.get<string>('openai.model');
    this.logger.log(`Initialized OpenAI with model: ${this.model}`);
  }

  async chat(
    courseId: string,
    query: string,
    topK?: number,
  ): Promise<{
    answer: string;
    sources: Array<{
      content: string;
      fileName: string;
      score: number;
    }>;
  }> {
    try {
      this.logger.log(`Processing chat query for course ${courseId}: ${query}`);

      // 1. Generate query embedding
      const queryEmbedding = await this.embeddingService.embedQuery(query);

      // 2. Vector search for relevant chunks (filtered by courseId)
      const searchResults = await this.vectorStoreService.vectorSearch(
        courseId,
        queryEmbedding,
        topK,
      );

      if (searchResults.length === 0) {
        return {
          answer:
            '죄송합니다. 해당 강의 자료에서 질문과 관련된 정보를 찾을 수 없습니다.',
          sources: [],
        };
      }

      // 3. Check relevance scores - if too low, the question might be out of scope
      const averageScore =
        searchResults.reduce((sum, r) => sum + (r['score'] || 0), 0) /
        searchResults.length;

      // 4. Prepare context from top-K results
      const context = searchResults
        .map((result, index) => `[${index + 1}] ${result.content}`)
        .join('\n\n');

      // 5. Build prompt with course scope limitation
      const systemPrompt = `You are a helpful teaching assistant for course ID: ${courseId}.

IMPORTANT INSTRUCTIONS:
- ONLY answer questions based on the provided course materials below
- If the question is outside the scope of this course material, politely decline to answer
- If the search results have low relevance (average score < 0.3), the question is likely out of scope
- Always provide clear, accurate, and educational answers in Korean
- When appropriate, cite which part of the materials you used
- If you cannot answer based on the materials, say: "죄송합니다. 이 질문은 현재 강의 자료의 범위를 벗어납니다."

Current average relevance score: ${averageScore.toFixed(3)}`;

      const userPrompt = `강의 자료 컨텍스트:
${context}

질문: ${query}

위의 강의 자료를 바탕으로 상세한 답변을 제공해주세요.`;

      // 6. Call OpenAI API
      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 1000,
      });

      const answer = completion.choices[0].message.content;

      // 7. Prepare sources
      const sources = searchResults.map((result) => ({
        content: result.content,
        fileName: result.metadata?.fileName || 'Unknown',
        score: result['score'] || 0,
      }));

      this.logger.log(
        `Successfully generated answer for course ${courseId} (avg score: ${averageScore.toFixed(3)})`,
      );

      return {
        answer,
        sources,
      };
    } catch (error) {
      this.logger.error(`Failed to process chat query: ${error.message}`);
      throw error;
    }
  }
}
