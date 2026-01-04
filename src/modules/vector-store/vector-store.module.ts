import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  CourseDocument,
  CourseDocumentSchema,
} from './schemas/course-document.schema';
import {
  CourseDocumentChunk,
  CourseDocumentChunkSchema,
} from './schemas/course-document-chunk.schema';
import { VectorStoreService } from './vector-store.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CourseDocument.name, schema: CourseDocumentSchema },
      { name: CourseDocumentChunk.name, schema: CourseDocumentChunkSchema },
    ]),
  ],
  providers: [VectorStoreService],
  exports: [VectorStoreService],
})
export class VectorStoreModule {}
