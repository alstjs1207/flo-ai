import { ApiProperty } from '@nestjs/swagger';

export class UploadResponseDto {
  @ApiProperty({ description: 'Course ID' })
  courseId: string;

  @ApiProperty({ description: 'Document ID' })
  documentId: string;

  @ApiProperty({ description: 'File name' })
  fileName: string;

  @ApiProperty({ description: 'File URL (GCS or local)' })
  fileUrl: string;

  @ApiProperty({ description: 'Upload status' })
  status: string;

  @ApiProperty({ description: 'Message' })
  message: string;
}
