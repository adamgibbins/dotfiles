// Prints the public transport journey to a place as JSON, or null if there is none.
import MapKit

struct Journey: Encodable {
  let destination: String
  let minutes: Int
  let departure: Double
  let arrival: Double
}

func findJourney(from origin: CLLocation, to query: String, arrivingBy arrival: Date) async throws
  -> Journey?
{
  let search = MKLocalSearch.Request()
  search.naturalLanguageQuery = query
  search.region = MKCoordinateRegion(
    center: origin.coordinate, latitudinalMeters: 50_000, longitudinalMeters: 50_000)
  guard let destination = try await MKLocalSearch(request: search).start().mapItems.first else {
    return nil
  }

  let request = MKDirections.Request()
  request.source = MKMapItem(location: origin, address: nil)
  request.destination = destination
  request.transportType = .transit
  request.arrivalDate = arrival
  let eta = try await MKDirections(request: request).calculateETA()
  guard eta.expectedTravelTime.isFinite else { return nil }
  return Journey(
    destination: destination.name ?? query,
    minutes: Int((eta.expectedTravelTime / 60).rounded(.up)),
    departure: eta.expectedDepartureDate.timeIntervalSince1970 * 1000,
    arrival: eta.expectedArrivalDate.timeIntervalSince1970 * 1000)
}

// Ends the process if Maps never answers and nothing is left to time it out.
alarm(45)

let args = CommandLine.arguments
guard args.count == 5, let latitude = Double(args[1]), let longitude = Double(args[2]),
  let arrival = Double(args[3])
else {
  FileHandle.standardError.write(
    Data("usage: transit-time LATITUDE LONGITUDE ARRIVAL_MS PLACE\n".utf8))
  exit(2)
}

do {
  let journey = try await findJourney(
    from: CLLocation(latitude: latitude, longitude: longitude), to: args[4],
    arrivingBy: Date(timeIntervalSince1970: arrival / 1000))
  print(String(decoding: try JSONEncoder().encode(journey), as: UTF8.self))
} catch let error as MKError where [.directionsNotFound, .placemarkNotFound].contains(error.code) {
  print("null")
} catch {
  FileHandle.standardError.write(Data("\(error)\n".utf8))
  exit(1)
}
