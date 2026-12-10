import { Card, CardContent, Grid2, Skeleton } from '@mui/material';

export function BookGridSkeleton({ count = 8 }) {
  return (
    <Grid2 container spacing={3}>
      {Array.from({ length: count }).map((_, idx) => (
        <Grid2 key={idx} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
          <Card>
            <Skeleton variant="rectangular" height={180} />
            <CardContent>
              <Skeleton width="80%" height={28} />
              <Skeleton width="55%" height={20} sx={{ mt: 0.5 }} />
              <Skeleton width="45%" height={20} sx={{ mt: 1.5 }} />
            </CardContent>
          </Card>
        </Grid2>
      ))}
    </Grid2>
  );
}
