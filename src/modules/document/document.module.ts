import { Module } from '@nestjs/common';
import { DocumentService } from './document.service';
import { EmbeddingModule } from '../embedding/embedding.module';
import { VectorStoreModule } from '../vector-store/vector-store.module';

@Module({
  imports: [EmbeddingModule, VectorStoreModule],
  providers: [DocumentService],
  exports: [DocumentService],
})
export class DocumentModule {}
