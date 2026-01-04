import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { DocumentModule } from '../document/document.module';
import { VectorStoreModule } from '../vector-store/vector-store.module';

@Module({
  imports: [DocumentModule, VectorStoreModule],
  controllers: [UploadController],
  providers: [UploadService],
  exports: [UploadService],
})
export class UploadModule {}
