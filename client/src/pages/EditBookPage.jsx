import { Alert, Box, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { bookApi } from '../api/bookApi.js';
import { BookForm } from '../components/books/BookForm.jsx';

export default function EditBookPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    bookApi
      .getById(id)
      .then((res) => setBook(res.data.book))
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !book) {
    return <Alert severity="error">{error || 'Book not found'}</Alert>;
  }

  const handleUpdate = async (formData) => {
    await bookApi.update(id, formData);
    navigate('/my-library');
  };

  return (
    <Card sx={{ maxWidth: 640, mx: 'auto' }}>
      <CardContent sx={{ p: 4 }}>
        <Typography variant="h5" gutterBottom>
          Edit Book Listing
        </Typography>
        <BookForm initialValues={book} onSubmit={handleUpdate} submitLabel="Update Book" />
      </CardContent>
    </Card>
  );
}
