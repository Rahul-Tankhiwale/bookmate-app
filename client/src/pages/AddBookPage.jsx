import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { bookApi } from '../api/bookApi.js';
import { BookForm } from '../components/books/BookForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AddBookPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleCreate = async (formData) => {
    await bookApi.create(formData);
    navigate('/my-library');
  };

  return (
    <Card sx={{ maxWidth: 640, mx: 'auto' }}>
      <CardContent sx={{ p: 4 }}>
        <Stack spacing={2}>
          <Typography variant="h5">Add a Book to Your Library</Typography>
          {!user?.location?.hasLocation && !user?.location?.hasCoordinates && (
            <Alert
              severity="warning"
              action={
                <Button size="small" color="inherit" component={RouterLink} to="/profile">
                  Set Location
                </Button>
              }
            >
              You must set your PIN code or GPS coordinates before listing a book.
            </Alert>
          )}
          <BookForm onSubmit={handleCreate} submitLabel="List Book" />
        </Stack>
      </CardContent>
    </Card>
  );
}
