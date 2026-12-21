import { Button, Container } from 'react-bootstrap';

export function App() {
  return (
    <Container as="main" className="py-4">
      <h1>engram</h1>
      <p>Flashcards with spaced repetition.</p>
      <Button variant="primary">Good</Button>
    </Container>
  );
}
