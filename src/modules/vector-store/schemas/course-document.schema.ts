import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document as MongooseDocument } from 'mongoose';

@Schema({ timestamps: true })
export class CourseDocument extends MongooseDocument {
  @Prop({ required: true, index: true })
  courseId: string;

  @Prop({ required: true })
  fileName: string;

  @Prop({ required: true })
  fileUrl: string;

  @Prop({ required: true })
  fileType: string;

  @Prop({ required: true })
  fileSize: number;

  @Prop({ default: 'processing' })
  status: string; // processing, completed, failed

  @Prop()
  errorMessage?: string;

  @Prop({ default: 0 })
  totalChunks: number;
}

export const CourseDocumentSchema =
  SchemaFactory.createForClass(CourseDocument);

// Create index for courseId for efficient querying
CourseDocumentSchema.index({ courseId: 1 });
