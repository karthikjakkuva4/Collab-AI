# AI_MODELS.md - AI/ML Integration Guide

## 🤖 AI/ML Strategy

CollabAI Hub integrates **4 AI libraries** for browser-based inference without backend overhead:

1. **TensorFlow.js 4.22** – Text generation, summarization
2. **Transformers.js** – NLP models (sentiment, classification)
3. **ml5.js** – Image detection and tagging
4. **Brain.js** – Time-series forecasting and recommendations

---

## 🔴 TensorFlow.js 4.22

### **Installation**

```bash
npm install @tensorflow/tfjs @tensorflow/tfjs-core
```

### **Text Generation (GPT-2)**

```typescript
import * as tf from '@tensorflow/tfjs';
import { loadGraphModel } from '@tensorflow/tfjs-converter';

class TextGenerator {
  private model: any;
  private tokenizer: any;

  async initialize() {
    // Load pre-trained GPT-2 model
    this.model = await loadGraphModel('indexeddb://gpt2-model');
    
    // Initialize tokenizer
    this.tokenizer = new GPT2Tokenizer();
  }

  async generateText(
    prompt: string,
    maxTokens: number = 50
  ): Promise<string> {
    const inputIds = this.tokenizer.encode(prompt);
    let inputTensor = tf.tensor2d([inputIds]);

    for (let i = 0; i < maxTokens; i++) {
      const output = this.model.predict(inputTensor);
      const logits = output.slice([0, -1, 0], [-1, -1, -1]);
      
      const nextTokenId = tf.argMax(logits, -1).dataSync()[0];
      inputIds.push(nextTokenId);
      
      inputTensor = tf.tensor2d([inputIds]);
      output.dispose();
    }

    return this.tokenizer.decode(inputIds);
  }
}

// Usage
const generator = new TextGenerator();
await generator.initialize();
const generated = await generator.generateText('Collaborative editing is');
console.log(generated); // "Collaborative editing is the future..."
```

### **Features**

- ✅ Runs entirely in browser (privacy-first)
- ✅ No server latency
- ✅ Hardware acceleration (GPU via WebGL)
- ⚠️ First load: ~20MB download
- ⚠️ Slower on CPU-only machines

---

## 🔵 Transformers.js (Hugging Face)

### **Installation**

```bash
npm install @xenova/transformers
```

### **Sentiment Analysis**

```typescript
import { pipeline } from '@xenova/transformers';

class SentimentAnalyzer {
  private classifier: any;

  async initialize() {
    // Load DistilBERT fine-tuned on SST-2
    this.classifier = await pipeline(
      'sentiment-analysis',
      'Xenova/distilbert-base-uncased-finetuned-sst-2'
    );
  }

  async analyzeSentiment(text: string): Promise<{
    label: 'POSITIVE' | 'NEGATIVE';
    score: number;
  }> {
    const result = await this.classifier(text);
    return {
      label: result[0].label === 'POSITIVE' ? 'POSITIVE' : 'NEGATIVE',
      score: result[0].score
    };
  }
}

// Usage
const analyzer = new SentimentAnalyzer();
await analyzer.initialize();
const sentiment = await analyzer.analyzeSentiment('This is amazing!');
console.log(sentiment); // { label: 'POSITIVE', score: 0.99 }
```

### **Text Summarization**

```typescript
class Summarizer {
  private summarizer: any;

  async initialize() {
    // T5 small model
    this.summarizer = await pipeline(
      'summarization',
      'Xenova/t5-small'
    );
  }

  async summarize(text: string, maxLength: number = 100): Promise<string> {
    const result = await this.summarizer(text, { max_length: maxLength });
    return result[0].summary_text;
  }
}

// Usage
const summarizer = new Summarizer();
await summarizer.initialize();
const summary = await summarizer.summarize(longDocumentText);
```

### **Available Models**

| Task | Model | Use Case |
|------|-------|----------|
| Sentiment | distilbert-base-sst-2 | Analyze comment tone |
| Classification | zero-shot-classification | Tag documents |
| Summarization | t5-small | Auto-summarize docs |
| NER | dslim-bert-ner | Extract entities |
| QA | deepset/roberta-base-squad2 | Answer questions |

---

## 🟢 ml5.js

### **Installation**

```bash
npm install ml5
```

### **Image Detection (COCO-SSD)**

```typescript
import ml5 from 'ml5';

class ImageTagger {
  private detector: any;

  async initialize() {
    this.detector = await ml5.objectDetector('coco-ssd');
  }

  async tagImage(imageElement: HTMLImageElement): Promise<{
    label: string;
    confidence: number;
    x: number;
    y: number;
    width: number;
    height: number;
  }[]> {
    const predictions = await this.detector.predict(imageElement);
    return predictions.map(p => ({
      label: p.label,
      confidence: p.confidence,
      x: p.x,
      y: p.y,
      width: p.width,
      height: p.height
    }));
  }
}

// Usage in React
export function ImageUploadComponent() {
  const [tags, setTags] = useState<any[]>([]);
  const tagger = new ImageTagger();

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    await tagger.initialize();
    const file = event.target.files?.[0];
    if (!file) return;

    const img = new Image();
    img.onload = async () => {
      const predictions = await tagger.tagImage(img);
      setTags(predictions);
    };
    img.src = URL.createObjectURL(file);
  };

  return (
    <div>
      <input type="file" onChange={handleImageUpload} />
      {tags.map(tag => (
        <div key={tag.label}>
          {tag.label}: {(tag.confidence * 100).toFixed(2)}%
        </div>
      ))}
    </div>
  );
}
```

---

## 🟡 Brain.js

### **Installation**

```bash
npm install brain.js
```

### **Productivity Forecasting**

```typescript
import { recurrent } from 'brain.js';

class ProductivityForecaster {
  private net: any;

  constructor() {
    this.net = new recurrent.LSTM();
  }

  async train(historicalData: { date: string; edits: number }[]) {
    const trainingData = historicalData.map(d => ({
      input: [d.edits / 100], // Normalize
      output: [(historicalData[historicalData.indexOf(d) + 1]?.edits || 0) / 100]
    })).slice(0, -1); // Remove last incomplete pair

    this.net.train(trainingData, {
      iterations: 500,
      errorThresh: 0.005,
      log: (details: any) => console.log(`Iteration ${details.iterations}`)
    });
  }

  predict(recentEdits: number[]): number[] {
    const normalized = recentEdits.map(e => e / 100);
    const predictions: number[] = [];

    for (let i = 0; i < 7; i++) {
      const nextValue = this.net.run(normalized.slice(-1)[0]);
      predictions.push(nextValue[0] * 100);
      normalized.push(nextValue[0]);
    }

    return predictions;
  }
}

// Usage
const forecaster = new ProductivityForecaster();
await forecaster.train(historicalProductivityData);
const nextWeekPrediction = forecaster.predict(lastSevenDaysEdits);
console.log('Predicted edits for next 7 days:', nextWeekPrediction);
```

---

## 🎯 Recommendations Engine

### **Collaborative Filtering (In-Memory)**

```typescript
interface User {
  id: string;
  name: string;
  preferences: { [key: string]: number }; // skill -> proficiency (0-1)
}

class RecommendationEngine {
  users: User[] = [];

  addUser(user: User) {
    this.users.push(user);
  }

  // Find similar users
  findSimilarUsers(userId: string, topN: number = 5): User[] {
    const targetUser = this.users.find(u => u.id === userId)!;
    
    const similarities = this.users
      .filter(u => u.id !== userId)
      .map(user => ({
        user,
        similarity: this.cosineSimilarity(
          targetUser.preferences,
          user.preferences
        )
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topN)
      .map(item => item.user);

    return similarities;
  }

  // Cosine similarity between preference vectors
  private cosineSimilarity(a: { [key: string]: number }, b: { [key: string]: number }): number {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    keys.forEach(key => {
      const valA = a[key] || 0;
      const valB = b[key] || 0;
      dotProduct += valA * valB;
      normA += valA * valA;
      normB += valB * valB;
    });

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-8);
  }

  // Recommend collaborators based on complementary skills
  recommendCollaborators(userId: string, documentTags: string[]): User[] {
    const targetUser = this.users.find(u => u.id === userId)!;
    const targetSkills = documentTags;

    const scored = this.users
      .filter(u => u.id !== userId)
      .map(user => ({
        user,
        skillCoverage: targetSkills.filter(skill => user.preferences[skill] > 0.5).length,
        complementarity: this.calculateComplementarity(targetUser, user)
      }))
      .sort((a, b) => (b.skillCoverage + b.complementarity) - (a.skillCoverage + a.complementarity))
      .slice(0, 3)
      .map(item => item.user);

    return scored;
  }

  private calculateComplementarity(user1: User, user2: User): number {
    // Higher score if user2 has skills user1 lacks
    const user1Skills = Object.keys(user1.preferences).filter(s => user1.preferences[s] > 0.5);
    const user2Skills = Object.keys(user2.preferences).filter(s => user2.preferences[s] > 0.5);
    
    const complementary = user2Skills.filter(s => !user1Skills.includes(s)).length;
    return complementary / user2Skills.length;
  }
}

// Usage
const engine = new RecommendationEngine();
engine.addUser({ id: 'user1', name: 'Alice', preferences: { frontend: 0.9, backend: 0.3 } });
engine.addUser({ id: 'user2', name: 'Bob', preferences: { backend: 0.8, devops: 0.7 } });

const recommendations = engine.recommendCollaborators('user1', ['frontend', 'backend']);
console.log('Recommended collaborators:', recommendations);
```

---

## 🔄 Integration with Frontend

### **React Hook for AI**

```typescript
// hooks/useAI.ts
import { useCallback, useRef, useState } from 'react';

interface AIModel {
  name: string;
  loaded: boolean;
  loading: boolean;
}

export function useAI() {
  const [models, setModels] = useState<Record<string, AIModel>>({
    sentiment: { name: 'DistilBERT', loaded: false, loading: false },
    textGen: { name: 'GPT-2', loaded: false, loading: false },
    imageTags: { name: 'COCO-SSD', loaded: false, loading: false }
  });

  const sentimentAnalyzer = useRef<SentimentAnalyzer | null>(null);
  const textGenerator = useRef<TextGenerator | null>(null);
  const imageTagger = useRef<ImageTagger | null>(null);

  const initializeSentiment = useCallback(async () => {
    if (models.sentiment.loaded || models.sentiment.loading) return;

    setModels(prev => ({
      ...prev,
      sentiment: { ...prev.sentiment, loading: true }
    }));

    sentimentAnalyzer.current = new SentimentAnalyzer();
    await sentimentAnalyzer.current.initialize();

    setModels(prev => ({
      ...prev,
      sentiment: { ...prev.sentiment, loaded: true, loading: false }
    }));
  }, [models.sentiment]);

  const analyzeSentiment = useCallback(async (text: string) => {
    await initializeSentiment();
    return sentimentAnalyzer.current?.analyzeSentiment(text);
  }, [initializeSentiment]);

  const generateText = useCallback(async (prompt: string) => {
    if (!textGenerator.current?.model) {
      textGenerator.current = new TextGenerator();
      await textGenerator.current.initialize();
    }
    return textGenerator.current.generateText(prompt);
  }, []);

  return {
    analyzeSentiment,
    generateText,
    models
  };
}

// Usage in component
export function CommentForm() {
  const { analyzeSentiment, models } = useAI();

  const handleSubmit = async (text: string) => {
    const sentiment = await analyzeSentiment(text);
    console.log('Detected sentiment:', sentiment);
  };

  return (
    <form onSubmit={handleSubmit}>
      <textarea />
      {models.sentiment.loading && <p>Analyzing sentiment...</p>}
    </form>
  );
}
```

---

## ⚡ Performance Optimization

### **Model Caching**

```typescript
// Cache models in IndexedDB after first load
async function cacheModel(modelName: string, model: any) {
  const db = await openDB('collab-ai-models', 1, {
    upgrade(db) {
      db.createObjectStore('models');
    }
  });
  await db.put('models', model, modelName);
}

async function getCachedModel(modelName: string) {
  const db = await openDB('collab-ai-models', 1);
  return db.get('models', modelName);
}
```

### **Lazy Loading Models**

```typescript
// Only load models when needed
export function useAIOnDemand() {
  const [modelReady, setModelReady] = useState(false);
  
  const loadModel = useCallback(async () => {
    if (modelReady) return;
    // Load model...
    setModelReady(true);
  }, [modelReady]);

  return { modelReady, loadModel };
}
```

### **WebWorker for Heavy Computation**

```typescript
// worker.ts
self.onmessage = async (event) => {
  const { text } = event.data;
  const sentiment = await analyzeSentiment(text);
  self.postMessage({ sentiment });
};

// main.ts
const worker = new Worker('worker.ts');
worker.postMessage({ text: 'This is great!' });
worker.onmessage = (event) => {
  console.log('Sentiment:', event.data.sentiment);
};
```

---

## 📊 Model Comparison

| Model | Size | Speed | Accuracy | Use Case |
|-------|------|-------|----------|----------|
| **DistilBERT** | ~250MB | Fast | 85%+ | Sentiment, Classification |
| **GPT-2** | ~500MB | Medium | Good | Text generation |
| **T5** | ~250MB | Medium | High | Summarization |
| **COCO-SSD** | ~30MB | Fast | 70%+ | Image detection |
| **LSTM** (Brain.js) | <1MB | Very Fast | Varies | Time-series |

---

**Last Updated**: January 6, 2026  
**Version**: 1.0