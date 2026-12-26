import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PdfDocumentViewer } from '../../src/components/PdfDocumentViewer';

export default function PDFViewerScreen() {
  const { url, title } = useLocalSearchParams<{ url: string; title: string }>();
  return <PdfDocumentViewer url={url} title={title} />;
}
