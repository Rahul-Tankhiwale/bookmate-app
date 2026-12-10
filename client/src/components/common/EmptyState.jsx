import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import { Box, Button, Typography } from '@mui/material';

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <Box
      sx={{
        textAlign: 'center',
        py: 7,
        px: 3,
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: 3,
        bgcolor: 'background.paper',
      }}
    >
      <MenuBookOutlinedIcon sx={{ fontSize: 52, color: 'text.secondary', mb: 1.5 }} />
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420, mx: 'auto', mb: 2.5 }}>
          {description}
        </Typography>
      )}
      {actionLabel && onAction && (
        <Button variant="contained" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </Box>
  );
}
