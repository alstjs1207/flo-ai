import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document as MongooseDocument, Types } from 'mongoose';

@Schema({ timestamps: true })
export class CourseDocumentChunk extends MongooseDocument {
  @Prop({ required: true, index: true })
  courseId: string;

  @Prop({ type: Types.ObjectId, ref: 'CourseDocument', required: true })
  documentId: Types.ObjectId;

  @Prop({ required: true })
  chunkIndex: number;

  @Prop({ required: true })
  content: string;

  @Prop({ type: [Number], required: true })
  embedding: number[];

  @Prop({ type: Object })
  metadata: {
    fileName: string;
    fileUrl: string;
    pageNumber?: number;
    startChar?: number;
    endChar?: number;
  };
}

export const CourseDocumentChunkSchema =
  SchemaFactory.createForClass(CourseDocumentChunk);

// Create compound index for efficient course-specific vector search
CourseDocumentChunkSchema.index({ courseId: 1 });

// MongoDB Atlas Vector Search Index (must be created manually in Atlas):
// {
//   "mappings": {
//     "dynamic": true,
//     "fields": {
//       "courseId": {
//         "type": "token"
//       },
//       "embedding": {
//         "type": "knnVector",
//         "dimensions": 1024,
//         "similarity": "cosine"
//       }
//     }
//   }
// }
