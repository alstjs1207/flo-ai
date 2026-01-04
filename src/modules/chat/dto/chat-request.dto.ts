import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsNumber, Min } from 'class-validator';

export class ChatRequestDto {
  @ApiProperty({ description: 'User question', example: 'What is machine learning?' })
  @IsString()
  @IsNotEmpty()
  query: string;

  @ApiProperty({
    description: 'Number of top results to retrieve',
    required: false,
    default: 5,
    example: 5,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  topK?: number;
}
