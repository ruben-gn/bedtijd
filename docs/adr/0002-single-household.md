# One household per deployment

The data model has no household or tenant: Children, Stories and Favourites are global to the instance. Bedtijd is built for one family, and a second family runs its own container. Adding tenancy later would touch every table and query, which we accept in exchange for a simpler schema now.
