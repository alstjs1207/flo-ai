import { ApiProperty } from '@nestjs/swagger';

class SourceDto {
  @ApiProperty({ description: 'Content of the source chunk' })
  content: string;

  @ApiProperty({ description: 'File name of the source document' })
  fileName: string;

  @ApiProperty({ description: 'Relevance score' })
  score: number;
}

export class ChatResponseDto {
  @ApiProperty({ description: 'Generated answer' })
  answer: string;

  @ApiProperty({ description: 'Source documents used', type: [SourceDto] })
  sources: SourceDto[];
}
