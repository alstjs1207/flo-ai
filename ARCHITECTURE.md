# Flo AI - 시스템 아키텍처 설계

## 시스템 개요

Flo AI는 RAG (Retrieval-Augmented Generation) 패턴을 기반으로 한 강의 자료 분석 챗봇 시스템입니다.

## 전체 아키텍처 다이어그램

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────────┐
│        NestJS API Server                │
│  ┌───────────────────────────────────┐  │
│  │         Upload Module             │  │
│  │  - File validation               │  │
│  │  - GCS upload (prod)             │  │
│  │  - Local storage (dev)           │  │
│  └────────────┬──────────────────────┘  │
│               │                          │
│  ┌────────────▼──────────────────────┐  │
│  │       Document Module             │  │
│  │  - PDF parsing (pdf-parse)       │  │
│  │  - Text chunking (langchain)     │  │
│  └────────────┬──────────────────────┘  │
│               │                          │
│  ┌────────────▼──────────────────────┐  │
│  │      Embedding Module             │  │
│  │  - Cohere API integration        │  │
│  │  - Vector generation             │  │
│  └────────────┬──────────────────────┘  │
│               │                          │
│  ┌────────────▼──────────────────────┐  │
│  │     VectorStore Module            │  │
│  │  - MongoDB operations            │  │
│  │  - Vector search                 │  │
│  └────────────┬──────────────────────┘  │
│               │                          │
│  ┌────────────▼──────────────────────┐  │
│  │         Chat Module               │  │
│  │  - Context assembly              │  │
│  │  - OpenAI API integration        │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
       │              │
       │              │
       ▼              ▼
┌─────────────┐  ┌──────────────┐
│  GCS / Local│  │  MongoDB     │
│   Storage   │  │  Atlas       │
│             │  │  (Vector DB) │
└─────────────┘  └──────────────┘
       │
       ▼
┌──────────────────┐
│  External APIs   │
│  - Cohere API    │
│  - OpenAI API    │
└──────────────────┘
```

## 데이터 플로우

### 1. 문서 업로드 및 처리 플로우

```
┌─────────┐
│ 1. File │
│ Upload  │
└────┬────┘
     │
     ▼
┌─────────────────┐
│ 2. Validation   │
│ - File type     │
│ - File size     │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│ 3. File Upload  │
│ - GCS (prod)    │
│ - Local (dev)   │
│ - Generate key  │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│ 4. DB Record    │
│ - Create doc    │
│ - Status: proc. │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│ 5. PDF Parse    │
│ - Extract text  │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│ 6. Chunking     │
│ - Split text    │
│ - 1000 chars    │
│ - 200 overlap   │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│ 7. Embedding    │
│ - Cohere API    │
│ - 1024-dim vec  │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│ 8. Vector Store │
│ - Save to DB    │
│ - Update status │
└─────────────────┘
```

### 2. 질문-응답 (Chat) 플로우

```
┌─────────────┐
│ 1. User     │
│    Query    │
└──────┬──────┘
       │
       ▼
┌──────────────────┐
│ 2. Query         │
│    Embedding     │
│    (Cohere)      │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ 3. Vector        │
│    Search        │
│    (MongoDB)     │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ 4. Retrieve      │
│    Top-K Chunks  │
│    (Default: 5)  │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ 5. Context       │
│    Assembly      │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ 6. Prompt        │
│    Construction  │
│    - System      │
│    - Context     │
│    - Query       │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ 7. OpenAI        │
│    API Call      │
│    (GPT-4)       │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ 8. Response      │
│    + Sources     │
└──────────────────┘
```

## 데이터베이스 스키마

### Document Collection

```typescript
{
  _id: ObjectId,
  fileName: string,
  fileUrl: string,
  fileType: string,
  fileSize: number,
  status: 'processing' | 'completed' | 'failed',
  errorMessage?: string,
  totalChunks: number,
  createdAt: Date,
  updatedAt: Date
}
```

### DocumentChunk Collection

```typescript
{
  _id: ObjectId,
  documentId: ObjectId,  // Reference to Document
  chunkIndex: number,
  content: string,
  embedding: number[],   // 1024-dimensional vector
  metadata: {
    fileName: string,
    fileUrl: string,
    pageNumber?: number,
    startChar?: number,
    endChar?: number
  },
  createdAt: Date,
  updatedAt: Date
}
```

### MongoDB Atlas Vector Index

Collection: `documentchunks`
Index Name: `vector_index`

```json
{
  "mappings": {
    "dynamic": true,
    "fields": {
      "embedding": {
        "type": "knnVector",
        "dimensions": 1024,
        "similarity": "cosine"
      }
    }
  }
}
```

## API 엔드포인트 설계

### Documents API

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/documents/upload` | 파일 업로드 |
| GET | `/api/documents` | 문서 목록 조회 |
| GET | `/api/documents/:id` | 문서 상세 조회 |
| DELETE | `/api/documents/:id` | 문서 삭제 |

### Chat API

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chat` | 질문하고 답변 받기 |

### Health API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | 헬스체크 |

## 모듈 의존성 다이어그램

```
AppModule
├── ConfigModule (Global)
├── MongooseModule (Global)
├── UploadModule
│   ├── DocumentModule
│   └── VectorStoreModule
├── DocumentModule
│   ├── EmbeddingModule
│   └── VectorStoreModule
├── EmbeddingModule
├── VectorStoreModule
│   └── MongooseModule
└── ChatModule
    ├── EmbeddingModule
    └── VectorStoreModule
```

## 외부 서비스 통합

### 1. Google Cloud Storage (프로덕션)
- **목적**: 업로드된 파일 저장
- **액세스**: 서비스 계정 키
- **개발 환경**: 로컬 파일시스템 사용

### 2. MongoDB Atlas
- **목적**: 벡터 데이터베이스
- **기능**: Vector Search
- **인덱스**: Cosine Similarity

### 3. Cohere API
- **목적**: 텍스트 임베딩
- **모델**: embed-multilingual-v3.0
- **차원**: 1024

### 4. OpenAI API
- **목적**: 자연어 생성
- **모델**: gpt-4-turbo-preview
- **Temperature**: 0.7

## 성능 고려사항

### 1. 비동기 처리
- 파일 업로드 후 문서 처리는 백그라운드에서 비동기로 실행
- 사용자는 즉시 응답 받고 처리 상태는 별도 조회

### 2. 배치 임베딩
- 여러 청크를 동시에 처리하여 Cohere API 호출 최소화
- 현재는 순차 처리, 향후 배치 처리로 개선 가능

### 3. 벡터 검색 최적화
- MongoDB Atlas Vector Search 인덱스 활용
- numCandidates를 topK의 10배로 설정하여 정확도 향상

### 4. 캐싱 (향후 개선)
- 자주 묻는 질문에 대한 캐싱
- Redis 등 활용 가능

## 보안 고려사항

1. **API 키 관리**: 환경변수로 관리, git 커밋 방지
2. **파일 검증**: MIME 타입 및 크기 제한
3. **CORS**: 필요한 도메인만 허용
4. **Rate Limiting**: 향후 추가 예정

## 확장 가능성

### 1. 수평 확장
- Docker 컨테이너 기반으로 여러 인스턴스 배포 가능
- Load Balancer 추가

### 2. 기능 확장
- 이미지/비디오 파일 지원
- 다국어 지원 강화
- 사용자 인증 추가
- 대화 히스토리 저장

### 3. 성능 개선
- 임베딩 캐싱
- 쿼리 최적화
- CDN 활용

## 배포 아키텍처

```
┌──────────────────────────────────────┐
│          Load Balancer               │
└────────────┬─────────────────────────┘
             │
      ┌──────┴──────┐
      │             │
┌─────▼─────┐ ┌────▼──────┐
│  Docker   │ │  Docker   │
│ Container │ │ Container │
│  (App 1)  │ │  (App 2)  │
└─────┬─────┘ └────┬──────┘
      │            │
      └──────┬─────┘
             │
    ┌────────┴─────────┐
    │                  │
┌───▼────┐      ┌──────▼────┐
│  GCS   │      │ MongoDB   │
│        │      │  Atlas    │
└────────┘      └───────────┘
```

## 모니터링 및 로깅

- **로깅**: NestJS Logger 사용
- **에러 추적**: 각 모듈별 에러 로깅
- **헬스체크**: `/api/health` 엔드포인트
- **메트릭**: 향후 Prometheus/Grafana 추가 가능

## 결론

이 아키텍처는 확장 가능하고 유지보수가 용이한 RAG 기반 챗봇 시스템을 제공합니다. 모듈화된 구조로 각 기능을 독립적으로 개발하고 테스트할 수 있으며, 필요에 따라 쉽게 확장할 수 있습니다.
