import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, cosineSimilarity, extractStructuredHotelData, generateLocalEmbedding } from '../src/lib/rag';

test('chunkText preserves full text beyond 5,000 characters without truncation', () => {
  const longText = Array.from({ length: 120 }, (_, i) => `Paragraph ${i + 1}: Deluxe Ocean Suite IDR 1850000 per night.`).join('\n');
  assert.ok(longText.length > 6000);
  const chunks = chunkText(longText, 900, 120);
  assert.ok(chunks.length >= 6);
  assert.ok(chunks.some((c) => c.includes('Paragraph 120')));
});

test('vector embeddings score matching hotel content higher than unrelated content', () => {
  const queryVec = generateLocalEmbedding('check-in time and caldera infinity suite rate');
  const relevantVec = generateLocalEmbedding('Check-in time 15:00 EET. Caldera Infinity Suite IDR 2950000 per night.');
  const unrelatedVec = generateLocalEmbedding('Airport sedan transfer and laundry dry cleaning service.');

  assert.ok(cosineSimilarity(queryVec, relevantVec) > cosineSimilarity(queryVec, unrelatedVec));
});

test('extractStructuredHotelData extracts rooms, check-in/out, and flags missing fields', async () => {
  const samplePdf = `
    Aegora Sanctuary Uluwatu Fact Sheet
    Check-in: 14:00 WIB
    Check-out: 12:00 WIB
    Deluxe King Suite - IDR 1.850.000 per night
    Royal Balinese Spa - IDR 750.000
  `;
  const { summary, missingFields } = await extractStructuredHotelData(samplePdf, 'Aegora Sanctuary Uluwatu');
  assert.equal(summary.checkInTime, '14:00 WIB');
  assert.equal(summary.checkOutTime, '12:00 WIB');
  assert.ok(summary.rooms.length >= 1);
  assert.ok(missingFields.includes('cancellationPolicy'));
});
