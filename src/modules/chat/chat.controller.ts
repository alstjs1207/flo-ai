import { Controller, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { ChatRequestDto } from './dto/chat-request.dto';
import { ChatResponseDto } from './dto/chat-response.dto';

@ApiTags('courses')
@Controller('courses')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post(':courseId/chat')
  @ApiOperation({
    summary: 'Ask a question and get AI-generated answer for a specific course',
  })
  async chat(
    @Param('courseId') courseId: string,
    @Body() chatRequest: ChatRequestDto,
  ): Promise<ChatResponseDto> {
    return this.chatService.chat(courseId, chatRequest.query, chatRequest.topK);
  }
}
